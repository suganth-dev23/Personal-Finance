import React, { useState, useMemo, useCallback, useDeferredValue, useTransition, useRef } from 'react';
import { Users, CheckCircle2, ChevronDown, ChevronUp, Link as LinkIcon, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { usePeerBalances } from '../../store/hooks';
import { useWindowVirtualizer } from '../../hooks/useWindowVirtualizer';
import { Contact, Transaction, SplitEntry, SettlementRecord } from '../../types/finance';
import { Money } from '../ui';
import { formatDate } from '../../utils/date';
import { roundCurrency } from '../../utils/currency';
import { EmptyState } from '../ui/EmptyState';
import { SettleUpModal } from './SettleUpModal';
import { EditSplitModal } from './EditSplitModal';
import { AddContactModal } from './AddContactModal';
import { SettlementHistoryView } from './SettlementHistoryView';
import { SettleSplitModal } from './SettleSplitModal';
import { TransactionModal } from '../transactions/TransactionModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import { PeopleSummaryCards } from './PeopleSummaryCards';
import { PeopleToolbar } from './PeopleToolbar';
import { UnnamedSplitsSection } from './UnnamedSplitsSection';
import { ContactRow } from './ContactRow';
import {
  EMPTY_SETTLEMENTS,
  EMPTY_SPLIT_ENTRIES,
  PeopleFilterType,
  PeopleTab,
  buildContactLedgerIndex,
  computeUnassignedTotals,
  filterActiveContacts,
  filterSettledContacts,
  filterUnassignedSplits,
  findSingleMatchingSettlementTransaction,
  splitContactsByBalance,
} from './peopleHelpers';

export const PeopleView: React.FC = () => {
  const { showToast } = useToast();
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const {
    contacts,
    transactions,
    settlements,
    addContact,
    deleteContact,
    deleteSettlement,
    quickToggleSettleTransaction,
    assignSplitToContact,
    linkSettlementToTransaction,
  } = useFinanceStore(
    useShallow((s) => ({
      contacts: s.contacts,
      transactions: s.transactions,
      settlements: s.settlements,
      addContact: s.addContact,
      deleteContact: s.deleteContact,
      deleteSettlement: s.deleteSettlement,
      quickToggleSettleTransaction: s.quickToggleSettleTransaction,
      assignSplitToContact: s.assignSplitToContact,
      linkSettlementToTransaction: s.linkSettlementToTransaction,
    }))
  );
  const { contactBalances, totalOwedToMe, totalIOwe } = usePeerBalances();

  const [activeTab, setActiveTab] = useState<PeopleTab>('contacts');
  const [expandedContactId, setExpandedContactId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [filterType, setFilterType] = useState<PeopleFilterType>('all');
  const [isFilterPending, startFilterTransition] = useTransition();

  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [splitModalContact, setSplitModalContact] = useState<Contact | null>(null);
  const [settleContact, setSettleContact] = useState<{
    contact: Contact;
    amount: number;
    settlement?: SettlementRecord;
  } | null>(null);
  const [editingSplitItem, setEditingSplitItem] = useState<{ tx: Transaction; split: SplitEntry } | null>(null);
  const [settleSplitTarget, setSettleSplitTarget] = useState<{
    contact: Contact;
    tx: Transaction;
    split: SplitEntry;
  } | null>(null);
  const [isSettledSectionOpen, setIsSettledSectionOpen] = useState(true);
  const [linkSuggestionPrompt, setLinkSuggestionPrompt] = useState<{
    settlementId: string;
    transaction: Transaction;
    contactName: string;
  } | null>(null);

  const balanceMap = useMemo(() => new Map(contactBalances.map(b => [b.contactId, b.netAmount])), [contactBalances]);
  const transactionMap = useMemo(() => new Map(transactions.map(t => [t.id, t])), [transactions]);
  const contactIdsSet = useMemo(() => new Set(contacts.map(c => c.id)), [contacts]);
  const { splitsByContactId, settlementsByContactId, settlementBySourceKey, unassignedSplits } = useMemo(
    () => buildContactLedgerIndex(transactions, settlements, contactIdsSet),
    [transactions, settlements, contactIdsSet]
  );
  const { activeContacts, settledContacts } = useMemo(
    () => splitContactsByBalance(contacts, balanceMap),
    [contacts, balanceMap]
  );
  const filteredActiveContacts = useMemo(
    () => filterActiveContacts(activeContacts, balanceMap, deferredSearchQuery, filterType),
    [activeContacts, balanceMap, deferredSearchQuery, filterType]
  );
  const filteredSettledContacts = useMemo(
    () => filterSettledContacts(settledContacts, deferredSearchQuery, filterType),
    [settledContacts, deferredSearchQuery, filterType]
  );
  const unassignedTotals = useMemo(() => computeUnassignedTotals(unassignedSplits), [unassignedSplits]);
  const filteredUnassignedSplits = useMemo(
    () => filterUnassignedSplits(unassignedSplits, deferredSearchQuery, filterType),
    [unassignedSplits, deferredSearchQuery, filterType]
  );
  const netOverall = roundCurrency(totalOwedToMe - totalIOwe);
  const isFiltering = isFilterPending || searchQuery !== deferredSearchQuery;

  const activeListRef = useRef<HTMLDivElement>(null);
  const settledListRef = useRef<HTMLDivElement>(null);
  const activeVirtualizer = useWindowVirtualizer({
    itemCount: filteredActiveContacts.length,
    estimateHeight: 112,
    overscan: 8,
    threshold: 50,
    containerRef: activeListRef,
  });
  const settledVirtualizer = useWindowVirtualizer({
    itemCount: isSettledSectionOpen ? filteredSettledContacts.length : 0,
    estimateHeight: 112,
    overscan: 8,
    threshold: 50,
    containerRef: settledListRef,
  });
  const visibleActiveContacts = filteredActiveContacts.slice(activeVirtualizer.startIndex, activeVirtualizer.endIndex);
  const visibleSettledContacts = filteredSettledContacts.slice(settledVirtualizer.startIndex, settledVirtualizer.endIndex);

  const handleCloseSplitModal = useCallback(() => setSplitModalContact(null), []);
  const handleToggleExpand = useCallback(
    (contactId: string) => setExpandedContactId(prev => (prev === contactId ? null : contactId)),
    []
  );
  const handleOpenSplitModal = useCallback((contact: Contact) => setSplitModalContact(contact), []);
  const handleOpenSettleContact = useCallback(
    (contact: Contact, amount: number, settlement?: SettlementRecord) =>
      setSettleContact({ contact, amount, settlement }),
    []
  );
  const handleOpenSettleSplit = useCallback(
    (contact: Contact, tx: Transaction, split: SplitEntry) => setSettleSplitTarget({ contact, tx, split }),
    []
  );
  const handleEditSplit = useCallback(
    (tx: Transaction, split: SplitEntry) => setEditingSplitItem({ tx, split }),
    []
  );
  const handleFilterChange = useCallback(
    (next: PeopleFilterType) => startFilterTransition(() => setFilterType(next)),
    []
  );
  const handleTabChange = useCallback(
    (tab: PeopleTab) => startFilterTransition(() => setActiveTab(tab)),
    []
  );
  const handleViewHistory = useCallback(() => handleTabChange('history'), [handleTabChange]);
  const handleOpenAddContact = useCallback(() => setIsAddContactOpen(true), []);

  const handleDeleteContact = useCallback(
    (contact: Contact) => {
      const bal = balanceMap.get(contact.id) || 0;
      const hasUnsettled = Math.abs(bal) > 0.01;
      const unsettledWarning = hasUnsettled
        ? `\n\n⚠️ WARNING: "${contact.name}" has an unsettled balance of ₹${Math.abs(bal).toFixed(2)} (${bal > 0 ? 'they owe you' : 'you owe them'})!\n`
        : '';
      const confirmMsg = `Are you sure you want to delete "${contact.name}"?${unsettledWarning}\nAll their split entries will be unlinked (preserved in Unassigned Splits) and their settlement history will be removed. This cannot be undone.`;
      setConfirmDialog({
        isOpen: true,
        title: 'Delete Contact',
        message: confirmMsg,
        onConfirm: () => {
          deleteContact(contact.id);
          showToast('info', 'Contact Deleted', `Contact "${contact.name}" was removed.`);
        },
      });
    },
    [balanceMap, deleteContact, showToast]
  );

  const handleDeleteSettlement = useCallback(
    (settlementId: string) => {
      setConfirmDialog({
        isOpen: true,
        title: 'Delete Settlement',
        message: 'Are you sure you want to delete this settlement record? Unsettled balances will be recalculated.',
        onConfirm: () => {
          deleteSettlement(settlementId);
          showToast('info', 'Settlement Deleted', 'Settlement record was deleted.');
        },
      });
    },
    [deleteSettlement, showToast]
  );

  const handleAssignSplit = useCallback(
    (txId: string, splitId: string, targetContactId: string, fallbackLabel?: string) => {
      if (targetContactId === '__new__') {
        const name = fallbackLabel?.replace(/\(unnamed\)/i, '').trim() || 'New Friend';
        const created = addContact({ name });
        assignSplitToContact(txId, splitId, created.id);
      } else if (targetContactId) {
        assignSplitToContact(txId, splitId, targetContactId);
      }
    },
    [addContact, assignSplitToContact]
  );

  const handleQuickTickSettle = useCallback(
    (tx: Transaction, split: SplitEntry, contact: Contact) => {
      const createdSettlement = quickToggleSettleTransaction(tx.id, split.id);
      const matchingTx = createdSettlement
        ? findSingleMatchingSettlementTransaction(tx, split, transactions, settlements)
        : null;
      setLinkSuggestionPrompt(
        createdSettlement && matchingTx
          ? { settlementId: createdSettlement.id, transaction: matchingTx, contactName: contact.name }
          : null
      );
    },
    [quickToggleSettleTransaction, transactions, settlements]
  );

  const renderContactRow = (contact: Contact) => (
    <ContactRow
      key={contact.id}
      contact={contact}
      netAmount={balanceMap.get(contact.id) || 0}
      isExpanded={expandedContactId === contact.id}
      splitEntries={splitsByContactId.get(contact.id) ?? EMPTY_SPLIT_ENTRIES}
      contactSettlements={settlementsByContactId.get(contact.id) ?? EMPTY_SETTLEMENTS}
      settlementBySourceKey={settlementBySourceKey}
      transactionMap={transactionMap}
      onToggleExpand={handleToggleExpand}
      onOpenSplitModal={handleOpenSplitModal}
      onOpenSettleContact={handleOpenSettleContact}
      onQuickTickSettle={handleQuickTickSettle}
      onOpenSettleSplit={handleOpenSettleSplit}
      onEditSplit={handleEditSplit}
      onDeleteSettlement={handleDeleteSettlement}
      onViewHistory={handleViewHistory}
      onDeleteContact={handleDeleteContact}
    />
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      <PeopleSummaryCards
        netOverall={netOverall}
        totalOwedToMe={totalOwedToMe}
        totalIOwe={totalIOwe}
        activeContactsCount={activeContacts.length}
        settledContactsCount={settledContacts.length}
        settlementsCount={settlements.length}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onAddContact={handleOpenAddContact}
      />

      {linkSuggestionPrompt && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/30 dark:border-emerald-500/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-slide-down">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-emerald-600 text-white flex-shrink-0 mt-0.5"><LinkIcon className="w-4 h-4" /></div>
            <div>
              <p className="text-xs font-bold text-ink-1">Found a matching bank transaction for {linkSuggestionPrompt.contactName}!</p>
              <p className="text-xs text-ink-2 mt-0.5">
                <span className="font-extrabold text-ink-1">{linkSuggestionPrompt.transaction.description}</span>{' '}
                (<Money value={linkSuggestionPrompt.transaction.amount} size="xs" /> on {formatDate(linkSuggestionPrompt.transaction.date)})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-center">
            <button
              onClick={() => {
                linkSettlementToTransaction(linkSuggestionPrompt.settlementId, linkSuggestionPrompt.transaction.id);
                setLinkSuggestionPrompt(null);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:opacity-95 text-on-primary shadow-xs text-xs font-bold transition-colors active:scale-95"
            >
              Link to Settlement
            </button>
            <button
              onClick={() => setLinkSuggestionPrompt(null)}
              className="p-1.5 rounded-xl text-ink-3 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-800"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'history' ? (
        <SettlementHistoryView onBackToContacts={() => handleTabChange('contacts')} />
      ) : (
        <>
          <PeopleToolbar
            activeContactsCount={activeContacts.length}
            searchQuery={searchQuery}
            filterType={filterType}
            onSearchChange={setSearchQuery}
            onFilterChange={handleFilterChange}
            onAddContact={handleOpenAddContact}
          />
          <div className={`space-y-4 transition-opacity ${isFiltering ? 'opacity-80' : 'opacity-100'}`}>
            <UnnamedSplitsSection
              splits={filteredUnassignedSplits}
              unassignedTotals={unassignedTotals}
              contacts={contacts}
              onQuickToggleSettle={quickToggleSettleTransaction}
              onAssignSplit={handleAssignSplit}
            />
            {filteredActiveContacts.length === 0 && filteredSettledContacts.length === 0 && filteredUnassignedSplits.length === 0 && (
              <EmptyState
                icon={Users}
                title={contacts.length === 0 ? 'No contacts added yet' : 'No debts or contacts matching filter'}
                description="Split dinner, grocery, or rent bills with friends when adding any transaction, or add a person here."
                actionLabel="Add First Person"
                onAction={handleOpenAddContact}
              />
            )}
            <div ref={activeListRef}>
              {activeVirtualizer.topSpacerHeight > 0 && <div aria-hidden="true" style={{ height: activeVirtualizer.topSpacerHeight }} />}
              <div className="space-y-4">{visibleActiveContacts.map(renderContactRow)}</div>
              {activeVirtualizer.bottomSpacerHeight > 0 && <div aria-hidden="true" style={{ height: activeVirtualizer.bottomSpacerHeight }} />}
            </div>
          </div>

          {filteredSettledContacts.length > 0 && (
            <div className="pt-4 border-t border-line space-y-3">
              <button
                onClick={() => setIsSettledSectionOpen(prev => !prev)}
                className="flex items-center justify-between w-full p-4 rounded-2xl bg-surface border border-line text-xs font-bold text-ink-2 hover:bg-sunken transition-colors"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Settled / All Square Contacts ({filteredSettledContacts.length})</span>
                </div>
                {isSettledSectionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {isSettledSectionOpen && (
                <div ref={settledListRef} className={isFiltering ? 'opacity-80 transition-opacity' : 'transition-opacity'}>
                  {settledVirtualizer.topSpacerHeight > 0 && <div aria-hidden="true" style={{ height: settledVirtualizer.topSpacerHeight }} />}
                  <div className="space-y-4">{visibleSettledContacts.map(renderContactRow)}</div>
                  {settledVirtualizer.bottomSpacerHeight > 0 && <div aria-hidden="true" style={{ height: settledVirtualizer.bottomSpacerHeight }} />}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <AddContactModal isOpen={isAddContactOpen} onClose={() => setIsAddContactOpen(false)} />
      <SettleUpModal
        isOpen={settleContact !== null}
        onClose={() => setSettleContact(null)}
        contact={settleContact?.contact || null}
        suggestedAmount={settleContact?.amount || 0}
        initialSettlement={settleContact?.settlement || null}
      />
      <EditSplitModal
        isOpen={editingSplitItem !== null}
        onClose={() => setEditingSplitItem(null)}
        transaction={editingSplitItem?.tx || null}
        splitEntry={editingSplitItem?.split || null}
      />
      {settleSplitTarget && (
        <SettleSplitModal
          isOpen={true}
          onClose={() => setSettleSplitTarget(null)}
          contact={settleSplitTarget.contact}
          transaction={settleSplitTarget.tx}
          splitEntry={settleSplitTarget.split}
        />
      )}
      {splitModalContact && (
        <TransactionModal isOpen={true} onClose={handleCloseSplitModal} initialContactId={splitModalContact.id} />
      )}
      <ConfirmDialog
        isOpen={Boolean(confirmDialog?.isOpen)}
        title={confirmDialog?.title || 'Confirm Action'}
        message={confirmDialog?.message || ''}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (confirmDialog?.onConfirm) confirmDialog.onConfirm();
          setConfirmDialog(null);
        }}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
