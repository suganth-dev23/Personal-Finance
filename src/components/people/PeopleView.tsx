import React, { useState, useMemo, useCallback, useDeferredValue, useTransition } from 'react';
import { m } from 'framer-motion';
import { Users, CheckCircle2, ChevronDown, ChevronUp, Link as LinkIcon, X, HandCoins, Plus } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { usePeerBalances } from '../../store/hooks';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { Contact, Transaction, SplitEntry, SettlementRecord } from '../../types/finance';
import { Money, Sheet, EmptyState } from '../ui';
import { formatDate } from '../../utils/date';
import { roundCurrency } from '../../utils/currency';
import { SettleUpModal } from './SettleUpModal';
import { EditSplitModal } from './EditSplitModal';
import { AddContactModal } from './AddContactModal';
import { SettlementHistoryView } from './SettlementHistoryView';
import { SettleSplitModal } from './SettleSplitModal';
import { ContactLedgerPanel } from './ContactLedgerPanel';
import { UpiQrCard } from './UpiQrCard';
import { TransactionModal } from '../transactions/TransactionModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import { PeopleSummaryCards } from './PeopleSummaryCards';
import { PeopleToolbar } from './PeopleToolbar';
import { UnnamedSplitsSection } from './UnnamedSplitsSection';
import { SPRING_BOUNCY, SPRING_SNAPPY } from '../../lib/motion-tokens';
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
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const reduced = useReducedMotion();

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
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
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

  const effectiveSelectedContact = useMemo(() => {
    if (selectedContactId) {
      const exact = contacts.find((c) => c.id === selectedContactId);
      if (exact) return exact;
    }
    return filteredActiveContacts[0] ?? filteredSettledContacts[0] ?? null;
  }, [selectedContactId, contacts, filteredActiveContacts, filteredSettledContacts]);

  const handleSelectContact = useCallback(
    (contactId: string) => {
      setSelectedContactId(contactId);
      if (!isDesktop) {
        setMobileSheetOpen(true);
      }
    },
    [isDesktop]
  );

  const handleCloseSplitModal = useCallback(() => setSplitModalContact(null), []);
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
          if (selectedContactId === contact.id) {
            setSelectedContactId(null);
            setMobileSheetOpen(false);
          }
          showToast('info', 'Contact Deleted', `Contact "${contact.name}" was removed.`);
        },
      });
    },
    [balanceMap, deleteContact, selectedContactId, showToast]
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

  const renderContactItem = (contact: Contact) => {
    const netAmount = balanceMap.get(contact.id) || 0;
    const isSettled = Math.abs(netAmount) <= 0.01;
    const isOwedToMe = netAmount > 0.01;
    const isActive = effectiveSelectedContact?.id === contact.id;
    const splitCount = (splitsByContactId.get(contact.id) ?? EMPTY_SPLIT_ENTRIES).length;

    return (
      <button
        key={contact.id}
        type="button"
        onClick={() => handleSelectContact(contact.id)}
        className={`relative z-10 w-full text-left p-3.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
          isActive
            ? 'border-primary/40 text-ink-1'
            : 'border-line bg-surface hover:bg-sunken/60 text-ink-1'
        }`}
      >
        {isActive && isDesktop && (
          <m.span
            layoutId="people-active-contact"
            transition={reduced ? { duration: 0 } : SPRING_SNAPPY}
            className="absolute inset-0 -z-10 rounded-2xl bg-primary-tint border border-primary/30"
          />
        )}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl font-black text-sm flex items-center justify-center border shrink-0 ${
              isSettled
                ? 'bg-positive-tint text-positive border-positive/25'
                : 'bg-sunken text-ink-1 border-line'
            }`}
          >
            {isSettled ? (
              <m.span
                initial={reduced ? undefined : { scale: 0.6 }}
                animate={{ scale: 1 }}
                transition={SPRING_BOUNCY}
              >
                <CheckCircle2 className="w-5 h-5" />
              </m.span>
            ) : (
              contact.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink-1 truncate">{contact.name}</p>
            <p className="text-xs text-ink-3 truncate">
              {splitCount} linked split{splitCount === 1 ? '' : 's'}
              {contact.upiId ? ' · UPI ready' : ''}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          {isSettled ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-positive-tint text-positive text-[11px] font-bold">
              ₹0 Square
            </span>
          ) : (
            <>
              <Money
                value={Math.abs(netAmount)}
                tone={isOwedToMe ? 'positive' : 'negative'}
                size="sm"
              />
              <p className="text-[11px] font-semibold text-ink-3">
                {isOwedToMe ? 'Owes you' : 'You owe'}
              </p>
            </>
          )}
        </div>
      </button>
    );
  };

  const renderDetailContent = (contact: Contact) => {
    const netAmount = balanceMap.get(contact.id) || 0;
    const isSettled = Math.abs(netAmount) <= 0.01;
    const isOwedToMe = netAmount > 0.01;
    const iOweThem = netAmount < -0.01;

    return (
      <div className="space-y-4">
        {/* Detail Header */}
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg border shrink-0 ${
                isSettled
                  ? 'bg-positive-tint text-positive border-positive/25'
                  : 'bg-primary-tint text-primary border-primary/25'
              }`}
            >
              {isSettled ? (
                <m.span
                  initial={reduced ? undefined : { scale: 0.5, rotate: -10 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SPRING_BOUNCY}
                >
                  <CheckCircle2 className="w-6 h-6" />
                </m.span>
              ) : (
                contact.name.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-extrabold text-ink-1 truncate">{contact.name}</h3>
              <p className="text-xs text-ink-3">
                {isSettled
                  ? 'All square! Zero pending balance.'
                  : isOwedToMe
                  ? 'Owes you'
                  : 'You owe'}
                {contact.upiId ? ` · ${contact.upiId}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenSplitModal(contact)}
              className="flex items-center gap-1 px-3 py-2 bg-sunken text-ink-2 hover:bg-line rounded-xl text-xs font-bold border border-line cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-reward" />
              <span>Split Bill</span>
            </button>
            {!isSettled && (
              <button
                type="button"
                onClick={() => handleOpenSettleContact(contact, Math.abs(netAmount))}
                className="flex items-center gap-1 px-3.5 py-2 bg-primary hover:opacity-95 text-on-primary rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                <HandCoins className="w-3.5 h-3.5" />
                <span>Settle</span>
              </button>
            )}
          </div>
        </div>

        {/* Authentic Scannable UPI QR when you owe them */}
        {iOweThem && contact.upiId && (
          <div className="px-5">
            <UpiQrCard
              upiId={contact.upiId}
              name={contact.name}
              amount={Math.abs(netAmount)}
              note={`Settlement with ${contact.name}`}
            />
          </div>
        )}

        <ContactLedgerPanel
          contact={contact}
          splitEntries={splitsByContactId.get(contact.id) ?? EMPTY_SPLIT_ENTRIES}
          contactSettlements={settlementsByContactId.get(contact.id) ?? EMPTY_SETTLEMENTS}
          settlementBySourceKey={settlementBySourceKey}
          transactionMap={transactionMap}
          onQuickTickSettle={handleQuickTickSettle}
          onOpenSettleSplit={handleOpenSettleSplit}
          onEditSplit={handleEditSplit}
          onEditSettlement={handleOpenSettleContact}
          onDeleteSettlement={handleDeleteSettlement}
          onViewHistory={handleViewHistory}
          onDeleteContact={handleDeleteContact}
        />
      </div>
    );
  };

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
        <div className="p-4 rounded-2xl bg-positive-tint border border-positive/30 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-positive text-white flex-shrink-0 mt-0.5"><LinkIcon className="w-4 h-4" /></div>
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
              type="button"
              onClick={() => {
                linkSettlementToTransaction(linkSuggestionPrompt.settlementId, linkSuggestionPrompt.transaction.id);
                setLinkSuggestionPrompt(null);
              }}
              className="px-3.5 py-1.5 rounded-xl bg-primary hover:opacity-95 text-on-primary shadow-xs text-xs font-bold transition-colors active:scale-95 cursor-pointer"
            >
              Link to Settlement
            </button>
            <button
              type="button"
              onClick={() => setLinkSuggestionPrompt(null)}
              className="p-1.5 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken cursor-pointer"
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

          <UnnamedSplitsSection
            splits={filteredUnassignedSplits}
            unassignedTotals={unassignedTotals}
            contacts={contacts}
            onQuickToggleSettle={quickToggleSettleTransaction}
            onAssignSplit={handleAssignSplit}
          />

          {filteredActiveContacts.length === 0 && filteredSettledContacts.length === 0 && filteredUnassignedSplits.length === 0 ? (
            <EmptyState
              icon={Users}
              title={contacts.length === 0 ? 'No contacts added yet' : 'No debts or contacts matching filter'}
              description="Split dinner, grocery, or rent bills with friends when adding any transaction, or add a person here."
              actionLabel="Add First Person"
              onAction={handleOpenAddContact}
            />
          ) : (
            <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 items-start transition-opacity ${isFiltering ? 'opacity-80' : 'opacity-100'}`}>
              {/* Left Master List */}
              <div className="lg:col-span-5 space-y-2.5">
                {filteredActiveContacts.map(renderContactItem)}

                {filteredSettledContacts.length > 0 && (
                  <div className="pt-3 border-t border-line space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setIsSettledSectionOpen(prev => !prev)}
                      className="flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl bg-surface border border-line text-xs font-bold text-ink-2 hover:bg-sunken transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-positive" />
                        <span>Settled ({filteredSettledContacts.length})</span>
                      </div>
                      {isSettledSectionOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                    {isSettledSectionOpen && (
                      <div className="space-y-2">{filteredSettledContacts.map(renderContactItem)}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Detail Pane (Desktop) */}
              <div className="hidden lg:block lg:col-span-7 surface-card rounded-2xl overflow-hidden sticky top-24">
                {effectiveSelectedContact ? (
                  renderDetailContent(effectiveSelectedContact)
                ) : (
                  <div className="p-10 text-center text-xs text-ink-3">
                    Select a contact on the left to inspect splits, settlements, and UPI QR.
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Mobile Slide-Over Ledger Sheet */}
      {!isDesktop && effectiveSelectedContact && (
        <Sheet
          isOpen={mobileSheetOpen}
          onClose={() => setMobileSheetOpen(false)}
          title={effectiveSelectedContact.name}
          subtitle="Shared splits, settlements & UPI"
          maxWidth="lg"
        >
          <div className="-mx-4 -my-4">
            {renderDetailContent(effectiveSelectedContact)}
          </div>
        </Sheet>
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
