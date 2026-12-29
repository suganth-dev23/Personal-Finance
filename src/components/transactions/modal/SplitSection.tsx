import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Check, Plus, Users, X } from 'lucide-react';
import { Contact } from '../../../types/finance';
import { Money } from '../../ui/Money';
import { Switch } from '../../ui/Switch';
import { SPRING_FLUID } from '../../../lib/motion-tokens';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { SplitRowItem } from './SplitRowItem';
import { MatchingRepaymentContact } from './types';
import { SplitEditorController } from './useSplitEditor';

interface SplitSectionProps {
  contacts: Contact[];
  numAmount: number;
  splits: SplitEditorController;
  matchingRepaymentContact: MatchingRepaymentContact | null;
  onSaveAsSettlement: (e: React.MouseEvent) => void;
  onDismissSettlementSuggestion: () => void;
}

export const SplitSection: React.FC<SplitSectionProps> = ({
  contacts,
  numAmount,
  splits,
  matchingRepaymentContact,
  onSaveAsSettlement,
  onDismissSettlementSuggestion,
}) => {
  const reduced = useReducedMotion();

  return (
    <>
      {/* Multi-Person Split Expense / IOU Section */}
      <div className="pt-2 border-t border-line">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold text-ink-1">
              Split this expense / IOU across people
            </span>
          </div>

          <Switch
            checked={splits.isSplitEnabled}
            onChange={splits.handleToggleSplitEnabled}
            size="sm"
            ariaLabel="Split this expense across people"
          />
        </div>

        <AnimatePresence initial={false}>
        {splits.isSplitEnabled && (
          <m.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={reduced ? { duration: 0 } : SPRING_FLUID}
            className="mt-3 p-3.5 bg-sunken rounded-2xl border border-line space-y-3"
          >
            {/* Auto Split Toggle & Add Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-line">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-ink-2">
                <input
                  type="checkbox"
                  checked={splits.autoSplitRemaining}
                  onChange={(e) => splits.handleToggleAutoSplit(e.target.checked)}
                  className="w-4 h-4 rounded text-reward focus:ring-primary border-line-input"
                />
                <span>Split remaining amount equally</span>
              </label>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => splits.handleAddNamedPerson()}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-primary hover:opacity-95 text-on-primary shadow-xs text-xs font-bold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Person</span>
                </button>

                <div className="flex items-center bg-surface rounded-xl border border-line overflow-hidden">
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={splits.unnamedCountToAdd}
                    onChange={(e) =>
                      splits.setUnnamedCountToAdd(Math.max(1, parseInt(e.target.value) || 1))
                    }
                    className="w-10 px-1.5 py-1 text-center text-xs font-bold text-ink-1 bg-transparent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => splits.handleAddUnnamedRows(splits.unnamedCountToAdd)}
                    className="px-2 py-1.5 bg-sunken hover:bg-sunken/80 text-ink-2 text-xs font-bold transition-colors border-l border-line"
                  >
                    + Add unnamed
                  </button>
                </div>
              </div>
            </div>

            {/* Inline New Person Modal/Bar if triggered */}
            {splits.isCreatingContact && (
              <div className="flex items-center gap-2 p-2 bg-surface rounded-xl border border-line dark:border-primary/60">
                <input
                  type="text"
                  placeholder="Enter new person's name..."
                  value={splits.newPersonName}
                  onChange={(e) => splits.setNewPersonName(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs font-bold text-ink-1 bg-transparent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={splits.handleCreateNewPerson}
                  className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-primary hover:opacity-90 text-on-primary"
                  title="Save person"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={splits.handleCancelCreatingContact}
                  className="p-1.5 rounded-xl bg-sunken text-ink-2 hover:bg-sunken/80"
                  title="Cancel"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Rows List */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {splits.splitRows.length === 0 ? (
                <div className="p-4 rounded-xl bg-surface border border-line border-dashed text-center">
                  <p className="text-xs text-ink-3 font-medium">
                    No split participants added yet. Click{' '}
                    <strong className="text-ink-1">&quot;Add Person&quot;</strong> above to allocate
                    shares.
                  </p>
                </div>
              ) : (
                splits.splitRows.map((row, index) => (
                  <SplitRowItem
                    key={row.id}
                    row={row}
                    index={index}
                    contacts={contacts}
                    autoSplitRemaining={splits.autoSplitRemaining}
                    onRowChange={splits.handleRowChange}
                    onTogglePin={splits.handleTogglePin}
                    onRemoveRow={splits.handleRemoveRow}
                    onStartCreatingForRow={splits.handleStartCreatingForRow}
                  />
                ))
              )}
            </div>

            {/* Running Breakdown Readout */}
            <div
              className={`p-2.5 rounded-xl text-xs flex items-center justify-between font-bold border ${
                splits.isOverAllocated
                  ? 'bg-negative-tint border-negative/30 text-negative'
                  : 'bg-surface border-line text-ink-2'
              }`}
            >
              <span className="inline-flex items-center gap-1 flex-wrap">
                Split:{' '}
                <Money
                  value={splits.sumOfSplits}
                  size="xs"
                  tone="neutral"
                  sign="never"
                  className="font-bold text-inherit"
                />{' '}
                of{' '}
                <Money
                  value={numAmount}
                  size="xs"
                  tone="neutral"
                  sign="never"
                  className="font-bold text-inherit"
                />
              </span>
              <span>
                {splits.isOverAllocated ? (
                  <span className="text-negative font-extrabold inline-flex items-center gap-1">
                    Exceeds total by{' '}
                    <Money
                      value={splits.sumOfSplits - numAmount}
                      size="xs"
                      tone="negative"
                      sign="never"
                      className="font-extrabold"
                    />
                    !
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    Your Share:{' '}
                    <Money
                      value={splits.yourShare}
                      size="xs"
                      tone="neutral"
                      sign="never"
                      className="font-black text-ink-1"
                    />
                  </span>
                )}
              </span>
            </div>
          </m.div>
        )}
        </AnimatePresence>
      </div>

      {/* Inline Suggestion for Repayment Settlement */}
      {matchingRepaymentContact && (
        <div className="p-3.5 rounded-2xl bg-sunken/60 border border-warning/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-base flex-shrink-0">💡</span>
            <p className="text-ink-1 font-medium">
              Looks like{' '}
              <strong className="font-extrabold text-primary">
                {matchingRepaymentContact.contact.name}
              </strong>
              &apos;s repayment of{' '}
              <Money
                value={numAmount}
                size="xs"
                tone="neutral"
                sign="never"
                className="font-bold text-ink-1"
              />
              .
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={onSaveAsSettlement}
              className="px-3 py-1.5 rounded-xl bg-primary hover:opacity-95 text-on-primary font-bold transition-colors shadow-xs active:scale-95"
            >
              Save &amp; Settle
            </button>
            <button
              type="button"
              onClick={onDismissSettlementSuggestion}
              className="p-1.5 rounded-xl text-ink-3 hover:text-ink-1"
              title="Dismiss suggestion"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
