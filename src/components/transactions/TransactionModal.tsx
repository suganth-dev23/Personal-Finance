import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { QuickLogPresetItem } from '../../constants/quickLogPresets';
import { useToast } from '../../context/ToastContext';
import { useSubmitOnce } from '../../hooks/useSubmitOnce';
import { usePeerBalances } from '../../store/hooks';
import { useFinanceStore } from '../../store/useFinanceStore';
import { PaymentMethod, SplitEntry, Transaction, TransactionType } from '../../types/finance';
import { numberToWordsINR } from '../../utils/currency';
import { getTodayString } from '../../utils/date';
import { Sheet } from '../ui/Sheet';
import { AmountTypeSection } from './modal/AmountTypeSection';
import { DetailsSection } from './modal/DetailsSection';
import { SplitSection } from './modal/SplitSection';
import {
  findMatchingRepaymentContact,
  getCategoryMatch,
  getInitialTab,
  getPersonSuggestions,
  getTabTransition,
  validateAmountField,
  validateCategoryField,
  validateDateField,
} from './modal/formHelpers';
import { validateAndBuildSplitPayload } from './modal/splitHelpers';
import { TransactionTab } from './modal/types';
import { useSplitEditor } from './modal/useSplitEditor';

export type { TransactionTab };

export interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTransaction?: Transaction | null;
  initialContactId?: string;
  initialTab?: TransactionTab;
}

interface TransactionFormProps {
  onClose: () => void;
  initialTransaction?: Transaction | null;
  initialContactId?: string;
  initialTab?: TransactionTab;
}

const TransactionForm: React.FC<TransactionFormProps> = ({
  onClose,
  initialTransaction,
  initialContactId,
  initialTab,
}) => {
  const { showToast } = useToast();
  const {
    transactions,
    categories,
    contacts,
    accounts,
    addContact,
    addTransaction,
    updateTransaction,
    recordSettlement,
  } = useFinanceStore(
    useShallow((s) => ({
      transactions: s.transactions,
      categories: s.categories,
      contacts: s.contacts,
      accounts: s.accounts,
      addContact: s.addContact,
      addTransaction: s.addTransaction,
      updateTransaction: s.updateTransaction,
      recordSettlement: s.recordSettlement,
    }))
  );
  const { contactBalances } = usePeerBalances();
  const { isSubmitting, startSubmit, reset } = useSubmitOnce();

  const [date, setDate] = useState<string>(() => initialTransaction?.date || getTodayString());
  const [amount, setAmount] = useState<string>(() =>
    initialTransaction ? initialTransaction.amount.toString() : ''
  );
  const [type, setType] = useState<TransactionType>(() =>
    initialTransaction ? initialTransaction.type : 'debit'
  );
  const [activeTab, setActiveTab] = useState<TransactionTab>(() =>
    initialTransaction ? getInitialTab(initialTransaction) : initialTab || 'expense'
  );
  const [category, setCategory] = useState<string>(
    () => initialTransaction?.category || 'Food & Dining'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    () => initialTransaction?.paymentMethod || 'UPI'
  );
  const [accountId, setAccountId] = useState<string>(() => initialTransaction?.accountId || '');
  const [toAccountId, setToAccountId] = useState<string>(() => initialTransaction?.toAccountId || '');
  const [description, setDescription] = useState<string>(
    () => initialTransaction?.description || ''
  );
  const [person, setPerson] = useState<string>(() => {
    if (initialTransaction) return initialTransaction.person || '';
    if (initialContactId) return contacts.find((c) => c.id === initialContactId)?.name || '';
    return '';
  });
  const [referenceId, setReferenceId] = useState<string>(
    () => initialTransaction?.referenceId || ''
  );
  const [dismissedSuggestion, setDismissedSuggestion] = useState<boolean>(false);

  const splits = useSplitEditor({
    initialTransaction,
    initialContactId,
    amount,
    person,
    contacts,
    addContact,
    showToast,
  });

  const balanceMap = useMemo(
    () => new Map(contactBalances.map((b) => [b.contactId, b.netAmount])),
    [contactBalances]
  );
  const personSuggestions = useMemo(() => getPersonSuggestions(transactions), [transactions]);
  const numAmount = parseFloat(amount) || 0;

  // Check if this manual transaction matches an existing contact's balance (Repayment Detection)
  const matchingRepaymentContact =
    !initialTransaction && !splits.isSplitEnabled && !dismissedSuggestion
      ? findMatchingRepaymentContact(contacts, balanceMap, type, numAmount)
      : null;

  const handleTabChange = (newTab: TransactionTab) => {
    setActiveTab(newTab);
    const next = getTabTransition(newTab, categories, category, paymentMethod, description);
    setType(next.type);
    if (next.category) setCategory(next.category);
    if (next.paymentMethod) setPaymentMethod(next.paymentMethod);
    if (next.description) setDescription(next.description);
  };

  const handleAmountChange = (newAmountStr: string) => {
    setAmount(newAmountStr);
    splits.recomputeForAmount(parseFloat(newAmountStr) || 0);
  };

  const handleApplyPreset = (preset: QuickLogPresetItem) => {
    handleAmountChange(String(preset.amount));
    setDescription(preset.description);
    setCategory(preset.category);
    setPaymentMethod('UPI');
  };

  const applyCategoryMatch = (skipLowConfidence: boolean) => {
    const match = getCategoryMatch(description, categories, skipLowConfidence);
    if (!match) return;
    setCategory(match.category);
    if (match.suggestedType) setType(match.suggestedType);
  };

  const fail = (title: string, message: string) => {
    showToast('danger', title, message);
    reset();
  };

  const handleSaveAsSettlement = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!matchingRepaymentContact || !startSubmit()) return;

    const amt = validateAmountField(amount);
    if ('error' in amt) return fail(amt.error.title, amt.error.message);
    const dt = validateDateField(date);
    if ('error' in dt) return fail(dt.error.title, dt.error.message);
    const catErr = validateCategoryField(category);
    if (catErr) return fail(catErr.title, catErr.message);

    const contactName = matchingRepaymentContact.contact.name;
    const trimmedDesc = description.trim() || `Repayment with ${contactName}`;
    const newTx = addTransaction({
      date: dt.sanitizedDate,
      amount: amt.finalAmount,
      type,
      kind: activeTab === 'transfer' ? 'transfer' : undefined,
      accountId: accountId || undefined,
      toAccountId: activeTab === 'transfer' ? toAccountId || undefined : undefined,
      category: category.trim(),
      paymentMethod,
      description: trimmedDesc,
      person: person.trim() || contactName,
      source: 'manual',
      referenceId: referenceId.trim() || undefined,
    });
    recordSettlement(
      matchingRepaymentContact.contact.id,
      amt.finalAmount,
      `Repayment: ${trimmedDesc}`,
      dt.sanitizedDate,
      undefined,
      undefined,
      newTx.id,
      matchingRepaymentContact.isOwedToMe ? 'they_owe_me' : 'i_owe_them'
    );
    showToast(
      'success',
      'Saved & Settled',
      `Recorded transaction and settled ₹${amt.finalAmount.toFixed(2)} with ${contactName}`
    );
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startSubmit()) return;

    const amt = validateAmountField(amount);
    if ('error' in amt) return fail(amt.error.title, amt.error.message);
    if (!description.trim()) {
      return fail('Missing Description', 'Please enter a description / merchant name');
    }
    const catErr = validateCategoryField(category);
    if (catErr) return fail(catErr.title, catErr.message);
    const dt = validateDateField(date);
    if ('error' in dt) return fail(dt.error.title, dt.error.message);

    if (activeTab === 'transfer' && accounts.length > 1) {
      if (!toAccountId) {
        return fail('Missing Destination Account', 'Please choose a destination account for the transfer.');
      }
      if (accountId && accountId === toAccountId) {
        return fail('Invalid Transfer', 'Source and destination accounts must be different.');
      }
    }

    let splitPayload: SplitEntry[] | undefined;
    if (splits.isSplitEnabled) {
      const splitResult = validateAndBuildSplitPayload(splits.splitRows, amt.finalAmount);
      if ('error' in splitResult) return fail(splitResult.error.title, splitResult.error.message);
      splitPayload = splitResult.payload;
    }

    const txFields = {
      date: dt.sanitizedDate,
      amount: amt.finalAmount,
      type,
      kind: activeTab === 'transfer' ? ('transfer' as const) : undefined,
      accountId: accountId || undefined,
      toAccountId: activeTab === 'transfer' ? toAccountId || undefined : undefined,
      category: category.trim(),
      paymentMethod,
      description: description.trim(),
      person: person.trim() || undefined,
      referenceId: referenceId.trim() || undefined,
      splitWith: splitPayload,
    };
    if (initialTransaction) updateTransaction(initialTransaction.id, txFields);
    else addTransaction({ ...txFields, source: 'manual' });
    onClose();
  };

  const isSubmitDisabled = splits.isOverAllocated || splits.isSplitEmpty;
  const words = numAmount > 0 ? numberToWordsINR(numAmount) : '';

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <AmountTypeSection
        activeTab={activeTab}
        onTabChange={handleTabChange}
        isEditing={Boolean(initialTransaction)}
        amount={amount}
        onAmountChange={handleAmountChange}
        onApplyPreset={handleApplyPreset}
        words={words}
      />
      <DetailsSection
        description={description}
        onDescriptionChange={setDescription}
        onDescriptionBlur={() => {
          if (!initialTransaction) applyCategoryMatch(true);
        }}
        onAutoCategorize={() => applyCategoryMatch(false)}
        person={person}
        onPersonChange={setPerson}
        personSuggestions={personSuggestions}
        category={category}
        onCategoryChange={setCategory}
        categories={categories}
        date={date}
        onDateChange={setDate}
        paymentMethod={paymentMethod}
        onPaymentMethodChange={setPaymentMethod}
        referenceId={referenceId}
        onReferenceIdChange={setReferenceId}
        accounts={accounts}
        accountId={accountId}
        onAccountIdChange={setAccountId}
        toAccountId={toAccountId}
        onToAccountIdChange={setToAccountId}
        isTransfer={activeTab === 'transfer'}
      />
      <SplitSection
        contacts={contacts}
        numAmount={numAmount}
        splits={splits}
        matchingRepaymentContact={matchingRepaymentContact}
        onSaveAsSettlement={handleSaveAsSettlement}
        onDismissSettlementSuggestion={() => setDismissedSuggestion(true)}
      />
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-line">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold text-ink-2 hover:bg-sunken transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitDisabled || isSubmitting}
          className={`px-6 py-2.5 rounded-xl text-sm font-bold text-on-primary shadow-xs transition-colors duration-150 ${
            isSubmitDisabled || isSubmitting
              ? 'bg-ink-3/40 cursor-not-allowed opacity-50'
              : 'bg-primary hover:opacity-95 active:scale-95'
          }`}
        >
          {initialTransaction ? 'Update Entry' : 'Save Transaction'}
        </button>
      </div>
    </form>
  );
};

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  initialTransaction,
  initialContactId,
  initialTab,
}) => {
  const [hasBeenOpened, setHasBeenOpened] = useState(isOpen);
  if (isOpen && !hasBeenOpened) setHasBeenOpened(true);

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={initialTransaction ? 'Edit Transaction' : initialTab === 'transfer' ? 'Internal Transfer' : 'Add New Transaction'}
      subtitle={
        initialTransaction
          ? 'Update transaction details'
          : 'Log an expense, income, or transfer entry'
      }
    >
      {hasBeenOpened && (
        <TransactionForm
          key={initialTransaction?.id ?? initialContactId ?? initialTab ?? 'new'}
          onClose={onClose}
          initialTransaction={initialTransaction}
          initialContactId={initialContactId}
          initialTab={initialTab}
        />
      )}
    </Sheet>
  );
};
