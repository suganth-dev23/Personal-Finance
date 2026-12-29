import React from 'react';
import { CheckCircle2, Circle, Users } from 'lucide-react';
import { Contact } from '../../types/finance';
import { Money } from '../ui';
import { formatDate } from '../../utils/date';
import { ContactSplitEntry, UnassignedTotals } from './peopleHelpers';

interface UnnamedSplitsSectionProps {
  splits: ContactSplitEntry[];
  unassignedTotals: UnassignedTotals;
  contacts: Contact[];
  onQuickToggleSettle: (txId: string, splitId: string) => void;
  onAssignSplit: (
    txId: string,
    splitId: string,
    targetContactId: string,
    fallbackLabel?: string
  ) => void;
}

export const UnnamedSplitsSection: React.FC<UnnamedSplitsSectionProps> = ({
  splits,
  unassignedTotals,
  contacts,
  onQuickToggleSettle,
  onAssignSplit,
}) => {
  if (splits.length === 0) return null;

  return (
    <div className="relative overflow-hidden bg-surface rounded-2xl border border-primary/30 dark:border-primary/40 shadow-sm transition-colors duration-200">
      {/* Gold Accent Hairline */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />

      <div className="p-4 sm:p-6">
        {/* Card Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-primary-tint text-primary flex items-center justify-center border border-primary/20">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-ink-1">
                  Unassigned &amp; Ad-Hoc Splits
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-warning-tint text-warning border border-warning/30 dark:text-reward border border-primary/25">
                  {splits.length} split{splits.length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-ink-3 mt-0.5">
                Splits recorded without a saved contact. Settle directly or assign to a friend below.
              </p>
            </div>
          </div>

          {/* Unassigned Net Balance */}
          <div className="flex items-center gap-3 self-start sm:self-center">
            {unassignedTotals.owedToMe > 0 && (
              <div className="text-right">
                <span className="text-xs font-semibold text-ink-3 block uppercase tracking-wider">
                  Owed to You
                </span>
                <Money value={unassignedTotals.owedToMe} tone="positive" size="sm" sign="always" />
              </div>
            )}
            {unassignedTotals.iOwe > 0 && (
              <div className="text-right">
                <span className="text-xs font-semibold text-ink-3 block uppercase tracking-wider">
                  You Owe
                </span>
                <Money value={-unassignedTotals.iOwe} tone="negative" size="sm" sign="always" />
              </div>
            )}
          </div>
        </div>

        {/* Split Entries List */}
        <div className="mt-4 space-y-2.5">
          {splits.map(({ tx, split }) => {
            const isTheyOweMe = split.direction === 'they_owe_me';
            return (
              <div
                key={`${tx.id}-${split.id}`}
                className={`p-3.5 rounded-2xl border transition-colors duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  split.settled
                    ? 'bg-sunken/50 border-line/50 opacity-70'
                    : 'bg-sunken border-line'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Quick Settle Checkbox */}
                  <button
                    type="button"
                    onClick={() => onQuickToggleSettle(tx.id, split.id)}
                    className={`p-1.5 rounded-xl transition-colors ${
                      split.settled
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/25'
                        : 'bg-surface text-ink-3 hover:text-reward border border-line'
                    }`}
                    title={split.settled ? 'Mark Unsettled' : 'Mark Settled'}
                  >
                    {split.settled ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-ink-1">
                        {split.label || 'Unnamed Person'}
                      </span>
                      {split.settled ? (
                        <span className="px-1.5 py-0.5 rounded-lg text-xs font-bold bg-line text-ink-2">
                          Settled
                        </span>
                      ) : (
                        <span
                          className={`px-1.5 py-0.5 rounded-lg text-xs font-bold ${
                            isTheyOweMe
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isTheyOweMe ? 'Owes you' : 'You owe'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-3 truncate mt-0.5">
                      {tx.description} • {formatDate(tx.date)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center flex-shrink-0">
                  <Money
                    value={isTheyOweMe ? split.amount : -split.amount}
                    size="sm"
                    tone={split.settled ? 'neutral' : (isTheyOweMe ? 'positive' : 'negative')}
                    sign="always"
                    className={split.settled ? 'line-through opacity-60' : ''}
                  />

                  {/* Assign to Contact Dropdown */}
                  <select
                    value=""
                    onChange={e =>
                      onAssignSplit(tx.id, split.id, e.target.value, split.label)
                    }
                    className="text-xs font-semibold rounded-xl border border-line bg-surface text-ink-2 px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer w-full sm:w-auto"
                  >
                    <option value="" disabled>
                      Assign to friend...
                    </option>
                    {contacts.map(c => (
                      <option key={c.id} value={c.id}>
                        Assign to {c.name}
                      </option>
                    ))}
                    <option value="__new__">
                      + Add as new friend &quot;{split.label || 'Friend'}&quot;
                    </option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
