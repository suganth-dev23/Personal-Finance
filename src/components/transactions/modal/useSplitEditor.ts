import { useCallback, useState } from 'react';
import { Contact, Transaction } from '../../../types/finance';
import { roundCurrency } from '../../../utils/currency';
import { generateId } from '../../../utils/id';
import { computeAutoSplits, getInitialSplitRows } from './splitHelpers';
import { SplitRowState } from './types';

type ToastKind = 'success' | 'danger' | 'warning' | 'info';

interface UseSplitEditorParams {
  initialTransaction?: Transaction | null;
  initialContactId?: string;
  amount: string;
  person: string;
  contacts: Contact[];
  addContact: (contact: Omit<Contact, 'id' | 'createdAt'>) => Contact;
  showToast: (type: ToastKind, title: string, message?: string) => void;
}

export function useSplitEditor({
  initialTransaction,
  initialContactId,
  amount,
  person,
  contacts,
  addContact,
  showToast,
}: UseSplitEditorParams) {
  const [isSplitEnabled, setIsSplitEnabled] = useState<boolean>(() => {
    if (initialTransaction) {
      return Boolean(initialTransaction.splitWith && initialTransaction.splitWith.length > 0);
    }
    return Boolean(initialContactId);
  });
  const [autoSplitRemaining, setAutoSplitRemaining] = useState<boolean>(() => {
    if (initialTransaction) {
      return !(initialTransaction.splitWith && initialTransaction.splitWith.length > 0);
    }
    return true;
  });
  const [splitRows, setSplitRows] = useState<SplitRowState[]>(() =>
    getInitialSplitRows(initialTransaction, initialContactId)
  );
  const [unnamedCountToAdd, setUnnamedCountToAdd] = useState<number>(3);
  const [isCreatingContact, setIsCreatingContact] = useState<boolean>(false);
  const [creatingContactForRowId, setCreatingContactForRowId] = useState<string | null>(null);
  const [newPersonName, setNewPersonName] = useState<string>('');

  const recomputeForAmount = useCallback(
    (newAmount: number) => {
      if (isSplitEnabled && autoSplitRemaining && splitRows.length > 0) {
        setSplitRows((prev) => computeAutoSplits(prev, newAmount, true));
      }
    },
    [isSplitEnabled, autoSplitRemaining, splitRows.length]
  );

  const handleAddNamedPerson = (preferredContactId?: string) => {
    const totalAmount = parseFloat(amount) || 0;
    const usedContactIds = new Set(splitRows.map((r) => r.contactId).filter(Boolean));
    const availableContact = contacts.find((c) => !usedContactIds.has(c.id));
    const targetContactId = preferredContactId || availableContact?.id;

    if (!targetContactId) {
      // Either contacts is empty or all contacts are already added to this split
      setIsCreatingContact(true);
      setCreatingContactForRowId(null);
      return;
    }

    const matchedContact = contacts.find((c) => c.id === targetContactId);
    const newRow: SplitRowState = {
      id: generateId('split'),
      contactId: targetContactId,
      label: matchedContact?.name,
      amount: 0,
      direction: 'they_owe_me',
      settled: false,
      isPinned: false,
    };

    setSplitRows((prev) => computeAutoSplits([...prev, newRow], totalAmount, autoSplitRemaining));
  };

  const handleAddUnnamedRows = (count: number) => {
    if (count <= 0) return;
    const totalAmount = parseFloat(amount) || 0;
    const currentCount = splitRows.length;

    const newRows: SplitRowState[] = [];
    for (let i = 0; i < count; i++) {
      newRows.push({
        id: generateId('split'),
        label: `Person ${currentCount + i + 1} (unnamed)`,
        amount: 0,
        direction: 'they_owe_me',
        settled: false,
        isPinned: false,
      });
    }

    setSplitRows((prev) =>
      computeAutoSplits([...prev, ...newRows], totalAmount, autoSplitRemaining)
    );
  };

  const handleRemoveRow = (rowId: string) => {
    const totalAmount = parseFloat(amount) || 0;
    setSplitRows((prev) =>
      computeAutoSplits(
        prev.filter((r) => r.id !== rowId),
        totalAmount,
        autoSplitRemaining
      )
    );
  };

  const handleRowChange = (rowId: string, updates: Partial<SplitRowState>) => {
    const totalAmount = parseFloat(amount) || 0;

    if (updates.contactId) {
      const isDuplicate = splitRows.some(
        (r) => r.id !== rowId && r.contactId === updates.contactId
      );
      if (isDuplicate) {
        showToast('warning', 'Duplicate Participant', 'This person is already added to this split.');
        return;
      }
    }

    setSplitRows((prev) => {
      const next = prev.map((r) => {
        if (r.id === rowId) {
          const updated = { ...r, ...updates };
          if (updates.amount !== undefined) {
            updated.isPinned = true;
          }
          if (updates.contactId) {
            updated.label = undefined;
          }
          return updated;
        }
        return r;
      });
      return computeAutoSplits(next, totalAmount, autoSplitRemaining);
    });
  };

  const handleTogglePin = (rowId: string) => {
    const totalAmount = parseFloat(amount) || 0;
    setSplitRows((prev) =>
      computeAutoSplits(
        prev.map((r) => (r.id === rowId ? { ...r, isPinned: !r.isPinned } : r)),
        totalAmount,
        autoSplitRemaining
      )
    );
  };

  const handleToggleAutoSplit = (checked: boolean) => {
    setAutoSplitRemaining(checked);
    const totalAmount = parseFloat(amount) || 0;
    if (checked) {
      setSplitRows((prev) => computeAutoSplits(prev, totalAmount, true));
    }
  };

  const handleToggleSplitEnabled = (enabled: boolean) => {
    setIsSplitEnabled(enabled);
    if (enabled && splitRows.length === 0) {
      const trimmedPerson = person.trim().toLowerCase();
      const matchedContact = trimmedPerson
        ? contacts.find((c) => c.name.toLowerCase() === trimmedPerson)
        : undefined;
      if (matchedContact) {
        handleAddNamedPerson(matchedContact.id);
      } else if (person.trim()) {
        const created = addContact({ name: person.trim() });
        handleAddNamedPerson(created.id);
      } else {
        handleAddNamedPerson();
      }
    }
  };

  const handleCreateNewPerson = () => {
    const trimmed = newPersonName.trim();
    if (!trimmed) return;
    const existing = contacts.find((c) => c.name.trim().toLowerCase() === trimmed.toLowerCase());
    const targetRowId = creatingContactForRowId;

    if (existing) {
      showToast('warning', 'Contact Exists', `A contact named "${existing.name}" already exists.`);
      setIsCreatingContact(false);
      setNewPersonName('');
      setCreatingContactForRowId(null);
      if (targetRowId) {
        handleRowChange(targetRowId, { contactId: existing.id, label: existing.name });
      }
      return;
    }

    const created = addContact({ name: trimmed });
    setIsCreatingContact(false);
    setNewPersonName('');
    setCreatingContactForRowId(null);

    if (targetRowId) {
      handleRowChange(targetRowId, { contactId: created.id, label: created.name });
    } else {
      handleAddNamedPerson(created.id);
    }
  };

  const handleStartCreatingForRow = (rowId: string) => {
    setCreatingContactForRowId(rowId);
    setIsCreatingContact(true);
  };

  const handleCancelCreatingContact = () => {
    setIsCreatingContact(false);
    setNewPersonName('');
    setCreatingContactForRowId(null);
  };

  const numAmount = parseFloat(amount) || 0;
  const sumOfSplits = roundCurrency(splitRows.reduce((acc, r) => acc + (r.amount || 0), 0));
  const yourShare = Math.max(0, roundCurrency(numAmount - sumOfSplits));
  const isOverAllocated = isSplitEnabled && sumOfSplits > numAmount + 0.01;
  const isSplitEmpty = isSplitEnabled && splitRows.length === 0;

  return {
    isSplitEnabled,
    autoSplitRemaining,
    splitRows,
    unnamedCountToAdd,
    setUnnamedCountToAdd,
    isCreatingContact,
    newPersonName,
    setNewPersonName,
    recomputeForAmount,
    handleAddNamedPerson,
    handleAddUnnamedRows,
    handleRemoveRow,
    handleRowChange,
    handleTogglePin,
    handleToggleAutoSplit,
    handleToggleSplitEnabled,
    handleCreateNewPerson,
    handleStartCreatingForRow,
    handleCancelCreatingContact,
    sumOfSplits,
    yourShare,
    isOverAllocated,
    isSplitEmpty,
  };
}

export type SplitEditorController = ReturnType<typeof useSplitEditor>;
