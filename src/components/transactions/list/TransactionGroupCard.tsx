import React, { useMemo, useRef } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { Category, Contact, Transaction } from '../../../types/finance';
import { useWindowVirtualizer } from '../../../hooks/useWindowVirtualizer';
import { Card, Money } from '../../ui';
import { TransactionTableRow, TransactionCardRow } from '../TransactionRow';
import { GroupByMode, TransactionGroup, VirtualTransactionEntry } from './types';

export interface TransactionGroupCardProps {
  group?: TransactionGroup;
  entries?: VirtualTransactionEntry[];
  groupBy: GroupByMode;
  isDesktop: boolean;
  selectedTxIds: Set<string>;
  highlightedTxId: string | null;
  deletingTxIds: Set<string>;
  categoryMap: Map<string, Category>;
  contactMap: Map<string, Contact>;
  filteredTransactionsLength: number;
  onToggleSelect: (id: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string, description: string) => void;
  onToggleSelectAll: () => void;
  getChildStyle: (index: number) => React.CSSProperties;
}

const GroupHeaderContent: React.FC<{
  title: string;
  count: number;
  groupIn: number;
  groupOut: number;
}> = ({ title, count, groupIn, groupOut }) => (
  <div className="flex items-center justify-between text-xs font-semibold">
    <span className="text-ink-1">
      {title} ({count})
    </span>
    <div className="flex items-center gap-3 font-numeric font-semibold">
      <Money value={groupIn} tone="income" size="xs" sign="always" />
      <span className="text-ink-3">/</span>
      <Money value={groupOut} tone="expense" size="xs" sign="always" />
    </div>
  </div>
);

export const TransactionGroupCard: React.FC<TransactionGroupCardProps> = React.memo(
  function TransactionGroupCard({
    group,
    entries,
    groupBy,
    isDesktop,
    selectedTxIds,
    highlightedTxId,
    deletingTxIds,
    categoryMap,
    contactMap,
    filteredTransactionsLength,
    onToggleSelect,
    onEdit,
    onDelete,
    onToggleSelectAll,
    getChildStyle,
  }) {
    const containerRef = useRef<HTMLDivElement>(null);

    const resolvedEntries = useMemo<VirtualTransactionEntry[]>(() => {
      if (entries) return entries;
      if (!group) return [];
      return group.items.map((tx, indexInGroup) => ({
        kind: 'tx',
        key: tx.id,
        tx,
        indexInGroup,
      }));
    }, [entries, group]);

    const virtualizer = useWindowVirtualizer({
      itemCount: resolvedEntries.length,
      estimateHeight: isDesktop ? 52 : 76,
      overscan: 6,
      threshold: 40,
      containerRef,
    });

    const visibleEntries = resolvedEntries.slice(virtualizer.startIndex, virtualizer.endIndex);
    const showCardHeader = !entries && group && groupBy !== 'none';
    const allSelected =
      selectedTxIds.size === filteredTransactionsLength && filteredTransactionsLength > 0;

    return (
      <Card variant="surface" padding="none" className="rounded-2xl overflow-hidden">
        {showCardHeader && (
          <div className="bg-sunken px-5 py-3 border-b border-line">
            <GroupHeaderContent
              title={group.title}
              count={group.items.length}
              groupIn={group.groupIn}
              groupOut={group.groupOut}
            />
          </div>
        )}

        {isDesktop ? (
          <div ref={containerRef} className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-line bg-sunken/70 text-xs font-medium text-ink-3">
                  <th className="py-3 px-4 w-10 text-center">
                    <button
                      type="button"
                      onClick={onToggleSelectAll}
                      className="text-ink-3 hover:text-ink-1"
                      aria-label="Toggle select all transactions"
                    >
                      {allSelected ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Description / Merchant</th>
                  <th className="py-3 px-4">Person</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-center w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {virtualizer.topSpacerHeight > 0 && (
                  <tr style={{ height: virtualizer.topSpacerHeight }} aria-hidden="true">
                    <td colSpan={8} className="p-0 border-0" />
                  </tr>
                )}
                {visibleEntries.map((entry, idx) => {
                  if (entry.kind === 'header') {
                    return (
                      <tr key={entry.key} className="bg-sunken border-y border-line">
                        <td colSpan={8} className="px-5 py-3">
                          <GroupHeaderContent
                            title={entry.title}
                            count={entry.count}
                            groupIn={entry.groupIn}
                            groupOut={entry.groupOut}
                          />
                        </td>
                      </tr>
                    );
                  }
                  const { tx } = entry;
                  return (
                    <TransactionTableRow
                      key={entry.key}
                      tx={tx}
                      catInfo={categoryMap.get(tx.category.toLowerCase())}
                      contactMap={contactMap}
                      isSelected={selectedTxIds.has(tx.id)}
                      isHighlighted={highlightedTxId === tx.id}
                      isDeleting={deletingTxIds.has(tx.id)}
                      onToggleSelect={onToggleSelect}
                      onEdit={onEdit}
                      onDelete={onDelete}
                      style={getChildStyle(Math.min(idx, 15))}
                    />
                  );
                })}
                {virtualizer.bottomSpacerHeight > 0 && (
                  <tr style={{ height: virtualizer.bottomSpacerHeight }} aria-hidden="true">
                    <td colSpan={8} className="p-0 border-0" />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div ref={containerRef} className="divide-y divide-line">
            {virtualizer.topSpacerHeight > 0 && (
              <div style={{ height: virtualizer.topSpacerHeight }} aria-hidden="true" />
            )}
            {visibleEntries.map((entry, idx) => {
              if (entry.kind === 'header') {
                return (
                  <div
                    key={entry.key}
                    className="bg-sunken px-5 py-3 border-b border-line"
                  >
                    <GroupHeaderContent
                      title={entry.title}
                      count={entry.count}
                      groupIn={entry.groupIn}
                      groupOut={entry.groupOut}
                    />
                  </div>
                );
              }
              const { tx } = entry;
              return (
                <TransactionCardRow
                  key={entry.key}
                  tx={tx}
                  catInfo={categoryMap.get(tx.category.toLowerCase())}
                  contactMap={contactMap}
                  isSelected={selectedTxIds.has(tx.id)}
                  isHighlighted={highlightedTxId === tx.id}
                  isDeleting={deletingTxIds.has(tx.id)}
                  onToggleSelect={onToggleSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  style={getChildStyle(Math.min(idx, 15))}
                />
              );
            })}
            {virtualizer.bottomSpacerHeight > 0 && (
              <div style={{ height: virtualizer.bottomSpacerHeight }} aria-hidden="true" />
            )}
          </div>
        )}
      </Card>
    );
  }
);
TransactionGroupCard.displayName = 'TransactionGroupCard';
