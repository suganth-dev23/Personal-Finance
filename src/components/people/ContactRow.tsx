import React from 'react';
import { ChevronDown, ChevronUp, HandCoins, Plus } from 'lucide-react';
import { Contact, SettlementRecord, SplitEntry, Transaction } from '../../types/finance';
import { Money } from '../ui';
import { ContactLedgerPanel } from './ContactLedgerPanel';
import { ContactSplitEntry } from './peopleHelpers';

interface ContactRowProps {
  contact: Contact;
  netAmount: number;
  isExpanded: boolean;
  splitEntries: ContactSplitEntry[];
  contactSettlements: SettlementRecord[];
  settlementBySourceKey: Map<string, SettlementRecord>;
  transactionMap: Map<string, Transaction>;
  onToggleExpand: (contactId: string) => void;
  onOpenSplitModal: (contact: Contact) => void;
  onOpenSettleContact: (contact: Contact, amount: number, settlement?: SettlementRecord) => void;
  onQuickTickSettle: (tx: Transaction, split: SplitEntry, contact: Contact) => void;
  onOpenSettleSplit: (contact: Contact, tx: Transaction, split: SplitEntry) => void;
  onEditSplit: (tx: Transaction, split: SplitEntry) => void;
  onDeleteSettlement: (settlementId: string) => void;
  onViewHistory: () => void;
  onDeleteContact: (contact: Contact) => void;
}

export const ContactRow: React.FC<ContactRowProps> = React.memo(function ContactRow({
  contact,
  netAmount,
  isExpanded,
  splitEntries,
  contactSettlements,
  settlementBySourceKey,
  transactionMap,
  onToggleExpand,
  onOpenSplitModal,
  onOpenSettleContact,
  onQuickTickSettle,
  onOpenSettleSplit,
  onEditSplit,
  onDeleteSettlement,
  onViewHistory,
  onDeleteContact,
}) {
  const isSettled = Math.abs(netAmount) <= 0.01;
  const isOwedToMe = netAmount > 0.01;

  return (
    <div className="bg-surface rounded-2xl border border-line shadow-sm overflow-hidden transition-colors duration-200">
      {/* Contact Card Header */}
      <div
        onClick={() => onToggleExpand(contact.id)}
        className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 cursor-pointer select-none hover:bg-sunken/50 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl font-black text-base sm:text-lg flex items-center justify-center border flex-shrink-0 ${
              isSettled
                ? 'bg-sunken text-ink-2 border-line'
                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20'
            }`}
          >
            {contact.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-ink-1 truncate">
              {contact.name}
            </h3>
            <p className="text-xs sm:text-xs text-ink-3 truncate">
              {contact.notes || `${splitEntries.length} linked split${splitEntries.length === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-line">
          {/* Balance Badge */}
          <div className="text-left sm:text-right">
            {isSettled ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 font-extrabold text-xs inline-flex items-center gap-1">
                <Money value={0} tone="neutral" size="sm" />
                <span>(Square)</span>
              </span>
            ) : isOwedToMe ? (
              <>
                <Money value={Math.abs(netAmount)} tone="positive" size="sm" />
                <p className="text-xs sm:text-xs font-bold text-ink-3">Owes You</p>
              </>
            ) : (
              <>
                <Money value={Math.abs(netAmount)} tone="neutral" size="sm" />
                <p className="text-xs sm:text-xs font-bold text-ink-3">You Owe</p>
              </>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                onOpenSplitModal(contact);
              }}
              className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-sunken text-ink-2 hover:bg-line rounded-xl text-xs font-bold transition-colors border border-line active:scale-95"
              title="Split a new bill or expense with this person"
            >
              <Plus className="w-3.5 h-3.5 text-reward" />
              <span className="hidden xs:inline">Split</span>
            </button>

            {!isSettled && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onOpenSettleContact(contact, Math.abs(netAmount));
                }}
                className="flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 bg-primary hover:opacity-90 text-on-primary rounded-xl text-xs font-bold shadow-sm transition-colors active:scale-95"
              >
                <HandCoins className="w-3.5 h-3.5" />
                <span>Settle</span>
              </button>
            )}

            <div className="p-1 sm:p-2 rounded-xl text-ink-3">
              {isExpanded ? (
                <ChevronUp className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <ChevronDown className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Breakdown */}
      {isExpanded && (
        <ContactLedgerPanel
          contact={contact}
          splitEntries={splitEntries}
          contactSettlements={contactSettlements}
          settlementBySourceKey={settlementBySourceKey}
          transactionMap={transactionMap}
          onQuickTickSettle={onQuickTickSettle}
          onOpenSettleSplit={onOpenSettleSplit}
          onEditSplit={onEditSplit}
          onEditSettlement={onOpenSettleContact}
          onDeleteSettlement={onDeleteSettlement}
          onViewHistory={onViewHistory}
          onDeleteContact={onDeleteContact}
        />
      )}
    </div>
  );
});
