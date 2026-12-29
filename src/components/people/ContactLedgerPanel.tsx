import React from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Edit3,
  History,
  Link as LinkIcon,
  Receipt,
  Trash2,
} from 'lucide-react';
import { Contact, SettlementRecord, SplitEntry, Transaction } from '../../types/finance';
import { Money } from '../ui';
import { formatDate } from '../../utils/date';
import { roundCurrency } from '../../utils/currency';
import { ContactSplitEntry, getSplitSourceKey } from './peopleHelpers';

interface ContactLedgerPanelProps {
  contact: Contact;
  splitEntries: ContactSplitEntry[];
  contactSettlements: SettlementRecord[];
  settlementBySourceKey: Map<string, SettlementRecord>;
  transactionMap: Map<string, Transaction>;
  onQuickTickSettle: (tx: Transaction, split: SplitEntry, contact: Contact) => void;
  onOpenSettleSplit: (contact: Contact, tx: Transaction, split: SplitEntry) => void;
  onEditSplit: (tx: Transaction, split: SplitEntry) => void;
  onEditSettlement: (contact: Contact, amount: number, settlement: SettlementRecord) => void;
  onDeleteSettlement: (settlementId: string) => void;
  onViewHistory: () => void;
  onDeleteContact: (contact: Contact) => void;
}

export const ContactLedgerPanel: React.FC<ContactLedgerPanelProps> = ({
  contact,
  splitEntries,
  contactSettlements,
  settlementBySourceKey,
  transactionMap,
  onQuickTickSettle,
  onOpenSettleSplit,
  onEditSplit,
  onEditSettlement,
  onDeleteSettlement,
  onViewHistory,
  onDeleteContact,
}) => {
  return (
    <div className="border-t border-line bg-sunken/40 p-5 sm:p-6 space-y-5">
      {/* Linked Transaction Splits */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h4 className="text-xs font-bold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
            <Receipt className="w-3.5 h-3.5 text-positive" />
            <span>Split Transactions ({splitEntries.length})</span>
          </h4>
          <span className="text-xs text-ink-3">
            Tap checkmark to quick-settle full amount
          </span>
        </div>

        {splitEntries.length === 0 ? (
          <p className="text-xs text-ink-3 italic">
            No transactions currently tagged with this person.
          </p>
        ) : (
          <div className="space-y-2">
            {splitEntries.map(({ tx, split }) => {
              const isSplitSettled = split.settled;
              const matchingSettlement = settlementBySourceKey.get(getSplitSourceKey(tx.id, split.id));
              const linkedTxId = split.linkedTransactionId || matchingSettlement?.linkedTransactionId;
              const linkedTx = linkedTxId ? transactionMap.get(linkedTxId) : null;
              const isPartial =
                split.settledAmount !== undefined &&
                split.settledAmount > 0 &&
                !split.settled;

              return (
                <div
                  key={`${tx.id}-${split.id}`}
                  className={`p-3.5 rounded-2xl border transition-colors duration-200 flex items-center justify-between gap-3 ${
                    isSplitSettled
                      ? 'bg-sunken/70 border-line/60'
                      : 'bg-surface border-line shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onQuickTickSettle(tx, split, contact)}
                      className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer ${
                        isSplitSettled
                          ? 'bg-positive text-white shadow-xs'
                          : 'border border-line text-ink-3 hover:border-positive hover:text-positive'
                      }`}
                      title={isSplitSettled ? 'Mark as Unsettled' : 'One-tap Mark as Settled in Full'}
                    >
                      {isSplitSettled ? (
                        <Check className="w-4 h-4" />
                      ) : (
                        <Circle className="w-4 h-4 text-line-input" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <p
                        className={`text-xs font-bold text-ink-1 truncate ${
                          isSplitSettled ? 'line-through text-ink-3' : ''
                        }`}
                      >
                        {tx.description}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-ink-3 flex-wrap">
                        <span>{formatDate(tx.date)}</span>
                        <span>•</span>
                        <span>
                          Total: <Money value={tx.amount} size="xs" />
                        </span>
                        <span>•</span>
                        <span
                          className={`font-semibold ${
                            split.direction === 'they_owe_me'
                              ? 'text-positive'
                              : 'text-negative'
                          }`}
                        >
                          {split.direction === 'they_owe_me' ? 'They Owe' : 'You Owe'}
                        </span>
                      </div>

                      {linkedTx && (
                        <div className="flex items-center gap-1.5 mt-1 text-xs text-positive font-bold">
                          <CheckCircle2 className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate">
                            Linked: {linkedTx.description} (<Money value={linkedTx.amount} size="xs" />)
                          </span>
                        </div>
                      )}

                      {isPartial && (
                        <div className="flex items-center gap-1.5 mt-1 text-xs text-ink-3 font-bold">
                          <span>
                            Partial: <Money value={split.settledAmount || 0} size="xs" /> paid •{' '}
                            <Money
                              value={roundCurrency(split.amount - (split.settledAmount || 0))}
                              size="xs"
                            />{' '}
                            open
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <Money
                      value={split.amount}
                      size="sm"
                      tone={split.direction === 'they_owe_me' ? 'positive' : 'negative'}
                      className={isSplitSettled ? 'line-through opacity-60' : ''}
                    />

                    <button
                      type="button"
                      onClick={() => onOpenSettleSplit(contact, tx, split)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer ${
                        isSplitSettled || linkedTx
                          ? 'bg-positive-tint text-positive border border-positive/25'
                          : 'bg-sunken text-ink-2 hover:text-positive hover:bg-positive-tint border border-line'
                      }`}
                      title="Connect Repayment Bank Transaction"
                    >
                      <LinkIcon className="w-3.5 h-3.5 text-positive" />
                      <span className="hidden sm:inline">
                        {isSplitSettled ? 'Linked' : 'Connect'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditSplit(tx, split)}
                      className="p-1.5 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken cursor-pointer"
                      title="Edit Split Details"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Settlement Records History */}
      {contactSettlements.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-line">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-positive" />
              <span>Recent Settlements ({contactSettlements.length})</span>
            </h4>

            <button
              type="button"
              onClick={onViewHistory}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              View all in History →
            </button>
          </div>

          <div className="space-y-1.5">
            {contactSettlements.slice(0, 4).map(set => {
              const linkedTx = set.linkedTransactionId
                ? transactionMap.get(set.linkedTransactionId)
                : null;

              return (
                <div
                  key={set.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-2.5 rounded-xl bg-surface border border-line text-xs gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <Money value={set.amount} size="sm" tone="positive" />
                    <span className="text-ink-2">{set.note || 'Settlement'}</span>
                    <span className="text-xs text-ink-3">({formatDate(set.date)})</span>

                    {linkedTx && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.2 rounded-lg bg-positive-tint text-positive text-xs font-bold">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        <span>Linked: {linkedTx.description}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => onEditSettlement(contact, set.amount, set)}
                      className="text-ink-3 hover:text-positive p-1 rounded-lg transition-colors cursor-pointer"
                      title="Edit Settlement"
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSettlement(set.id)}
                      className="text-ink-3 hover:text-negative p-1 rounded-lg transition-colors cursor-pointer"
                      title="Delete Settlement"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Delete Contact Action */}
      <div className="pt-2 flex justify-end">
        <button
          type="button"
          onClick={() => onDeleteContact(contact)}
          className="text-xs font-semibold text-negative hover:underline flex items-center gap-1 cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
          <span>Delete Person &amp; Unlink Splits</span>
        </button>
      </div>
    </div>
  );
};
