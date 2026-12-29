import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { Transaction } from '../../types/finance';
import { getTodayString } from '../../utils/date';
import { useStaggerChildren } from '../../hooks/useStaggerChildren';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useToast } from '../../context/ToastContext';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { TransactionGroupCard } from './list/TransactionGroupCard';
import { TransactionFiltersBar } from './list/TransactionFiltersBar';
import { TransactionBulkToolbar } from './list/TransactionBulkToolbar';
import { TransactionSummaryStrip, TransactionEmptyState } from './list/TransactionSummaryStrip';
import { DEFAULT_TRANSACTION_FILTERS, TransactionFilters } from './list/types';
import {
  buildTransactionsCsv,
  filterAndSortTransactions,
  flattenTransactionGroups,
  groupTransactions,
} from './list/transactionListUtils';

interface TransactionListViewProps {
  onOpenAddModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

const VIRTUALIZE_GROUP_TX_THRESHOLD = 40;
const VIRTUALIZE_GROUP_ENTRIES_THRESHOLD = 50;

export const TransactionListView: React.FC<TransactionListViewProps> = React.memo(
  function TransactionListView({ onOpenAddModal, onEditTransaction }) {
    const isDesktop = useMediaQuery('(min-width: 768px)');
    const { containerRef, getChildStyle } = useStaggerChildren(25);
    const {
      transactions,
      categories,
      contacts,
      deleteTransaction,
      deleteMultipleTransactions,
      captureDeleteSnapshot,
      restoreTransactions,
      subscribeFinanceEvent,
    } = useFinanceStore(
      useShallow(s => ({
        transactions: s.transactions,
        categories: s.categories,
        contacts: s.contacts,
        deleteTransaction: s.deleteTransaction,
        deleteMultipleTransactions: s.deleteMultipleTransactions,
        captureDeleteSnapshot: s.captureDeleteSnapshot,
        restoreTransactions: s.restoreTransactions,
        subscribeFinanceEvent: s.subscribeFinanceEvent,
      }))
    );
    const { showToast } = useToast();

    const [highlightedTxId, setHighlightedTxId] = useState<string | null>(null);
    const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [deletingTxIds, setDeletingTxIds] = useState<Set<string>>(new Set());
    const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());
    const [confirmDialog, setConfirmDialog] = useState<{
      isOpen: boolean;
      title: string;
      message: string;
      onConfirm: () => void;
    } | null>(null);

    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState<TransactionFilters>(DEFAULT_TRANSACTION_FILTERS);

    const handleUpdateFilters = useCallback((patch: Partial<TransactionFilters>) => {
      setFilters(prev => ({ ...prev, ...patch }));
    }, []);

    useEffect(() => {
      if (!subscribeFinanceEvent) return;
      const unsubscribe = subscribeFinanceEvent(event => {
        if (event.type === 'transaction_added' && event.tx?.id) {
          setHighlightedTxId(event.tx.id);
          if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = setTimeout(() => {
            setHighlightedTxId(null);
            highlightTimerRef.current = null;
          }, 3000);
        }
      });
      return () => {
        unsubscribe?.();
        if (highlightTimerRef.current) {
          clearTimeout(highlightTimerRef.current);
          highlightTimerRef.current = null;
        }
      };
    }, [subscribeFinanceEvent]);

    const distinctPersons = useMemo(() => {
      const set = new Set<string>();
      transactions.forEach(t => {
        if (t.person && t.person.trim()) set.add(t.person.trim());
      });
      return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }, [transactions]);

    const categoryMap = useMemo(
      () => new Map(categories.map(c => [c.name.toLowerCase(), c])),
      [categories]
    );

    const contactMap = useMemo(
      () => new Map(contacts.map(c => [c.id, c])),
      [contacts]
    );

    const filteredTransactions = useMemo(
      () => filterAndSortTransactions(transactions, filters, searchQuery, contactMap),
      [transactions, filters, searchQuery, contactMap]
    );

    const filteredIncome = useMemo(
      () => filteredTransactions.filter(t => t.type === 'credit').reduce((a, b) => a + b.amount, 0),
      [filteredTransactions]
    );

    const filteredExpense = useMemo(
      () => filteredTransactions.filter(t => t.type === 'debit').reduce((a, b) => a + b.amount, 0),
      [filteredTransactions]
    );

    const filteredNet = filteredIncome - filteredExpense;

    const visibleSelectedTxIds = useMemo(() => {
      if (selectedTxIds.size === 0) return selectedTxIds;
      const visibleIds = new Set(filteredTransactions.map(t => t.id));
      const next = new Set<string>();
      selectedTxIds.forEach(id => {
        if (visibleIds.has(id)) next.add(id);
      });
      return next;
    }, [selectedTxIds, filteredTransactions]);

    const toggleSelectAll = useCallback(() => {
      setSelectedTxIds(prev =>
        prev.size === filteredTransactions.length && filteredTransactions.length > 0
          ? new Set()
          : new Set(filteredTransactions.map(t => t.id))
      );
    }, [filteredTransactions]);

    const toggleSelectOne = useCallback((id: string) => {
      setSelectedTxIds(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    }, []);

    const handleDeselectAll = useCallback(() => setSelectedTxIds(new Set()), []);

    const handleEdit = useCallback(
      (tx: Transaction) => {
        onEditTransaction(tx);
      },
      [onEditTransaction]
    );

    const handleDeleteTransaction = useCallback(
      (txId: string, desc: string) => {
        if (!transactions.some(t => t.id === txId)) return;
        setConfirmDialog({
          isOpen: true,
          title: 'Delete Transaction',
          message: `Are you sure you want to delete transaction "${desc}"?`,
          onConfirm: () => {
            setDeletingTxIds(prev => new Set(prev).add(txId));
            const snapshot = captureDeleteSnapshot(txId);
            deleteTransaction(txId);
            setDeletingTxIds(prev => {
              const next = new Set(prev);
              next.delete(txId);
              return next;
            });
            setSelectedTxIds(prev => {
              if (!prev.has(txId)) return prev;
              const next = new Set(prev);
              next.delete(txId);
              return next;
            });
            showToast('info', 'Transaction Removed', desc, 5000, {
              label: 'Undo',
              onClick: () => {
                if (snapshot) restoreTransactions([snapshot]);
              },
            });
          },
        });
      },
      [transactions, captureDeleteSnapshot, deleteTransaction, restoreTransactions, showToast]
    );

    const handleBulkDelete = useCallback(() => {
      const visibleIds = new Set(filteredTransactions.map(t => t.id));
      const targetIds = transactions
        .filter(t => selectedTxIds.has(t.id) && visibleIds.has(t.id))
        .map(t => t.id);
      if (targetIds.length === 0) return;

      setConfirmDialog({
        isOpen: true,
        title: 'Delete Transactions',
        message: `Are you sure you want to delete ${targetIds.length} transaction${targetIds.length > 1 ? 's' : ''}?`,
        onConfirm: () => {
          setDeletingTxIds(new Set(targetIds));
          const snapshots = targetIds
            .map(id => captureDeleteSnapshot(id))
            .filter((s): s is NonNullable<typeof s> => s !== null);
          deleteMultipleTransactions(targetIds);
          setDeletingTxIds(new Set());
          setSelectedTxIds(prev => {
            const next = new Set(prev);
            targetIds.forEach(id => next.delete(id));
            return next;
          });
          showToast(
            'info',
            'Transactions Removed',
            `${targetIds.length} transaction${targetIds.length > 1 ? 's' : ''} deleted`,
            5000,
            {
              label: 'Undo',
              onClick: () => {
                if (snapshots.length > 0) restoreTransactions(snapshots);
              },
            }
          );
        },
      });
    }, [
      filteredTransactions,
      transactions,
      selectedTxIds,
      captureDeleteSnapshot,
      deleteMultipleTransactions,
      restoreTransactions,
      showToast,
    ]);

    const exportToCSV = useCallback(() => {
      if (filteredTransactions.length === 0) {
        showToast('info', 'Export Transactions', 'No transactions found to export.');
        return;
      }
      const csvContent = buildTransactionsCsv(filteredTransactions);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `dhanveda_transactions_${getTodayString()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, [filteredTransactions, showToast]);

    const groupedTransactions = useMemo(
      () =>
        groupTransactions(
          filteredTransactions,
          filters.groupBy,
          filteredIncome,
          filteredExpense,
          filteredNet
        ),
      [filteredTransactions, filters.groupBy, filteredIncome, filteredExpense, filteredNet]
    );

    const shouldFlattenGroups = useMemo(() => {
      if (filters.groupBy === 'none') return false;
      const totalEntries = groupedTransactions.reduce(
        (sum, g) => (g.items.length > 0 ? sum + 1 + g.items.length : sum),
        0
      );
      return (
        filteredTransactions.length > VIRTUALIZE_GROUP_TX_THRESHOLD ||
        totalEntries > VIRTUALIZE_GROUP_ENTRIES_THRESHOLD
      );
    }, [filters.groupBy, groupedTransactions, filteredTransactions.length]);

    const flatEntries = useMemo(
      () => (shouldFlattenGroups ? flattenTransactionGroups(groupedTransactions) : null),
      [shouldFlattenGroups, groupedTransactions]
    );

    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-16">
        <TransactionSummaryStrip
          filteredCount={filteredTransactions.length}
          totalCount={transactions.length}
          filteredIncome={filteredIncome}
          filteredExpense={filteredExpense}
          filteredNet={filteredNet}
          onExportCsv={exportToCSV}
          onOpenAddModal={onOpenAddModal}
        />

        <TransactionFiltersBar
          totalCount={transactions.length}
          categories={categories}
          distinctPersons={distinctPersons}
          filters={filters}
          onSearchChange={setSearchQuery}
          onUpdateFilters={handleUpdateFilters}
        />

        <TransactionBulkToolbar
          selectedCount={visibleSelectedTxIds.size}
          onDeselectAll={handleDeselectAll}
          onBulkDelete={handleBulkDelete}
        />

        {filteredTransactions.length === 0 ? (
          <TransactionEmptyState
            hasTransactions={transactions.length > 0}
            onOpenAddModal={onOpenAddModal}
          />
        ) : (
          <div ref={containerRef} className="space-y-6">
            {flatEntries ? (
              <TransactionGroupCard
                entries={flatEntries}
                groupBy={filters.groupBy}
                isDesktop={isDesktop}
                selectedTxIds={visibleSelectedTxIds}
                highlightedTxId={highlightedTxId}
                deletingTxIds={deletingTxIds}
                categoryMap={categoryMap}
                contactMap={contactMap}
                filteredTransactionsLength={filteredTransactions.length}
                onToggleSelect={toggleSelectOne}
                onEdit={handleEdit}
                onDelete={handleDeleteTransaction}
                onToggleSelectAll={toggleSelectAll}
                getChildStyle={getChildStyle}
              />
            ) : (
              groupedTransactions.map(group =>
                group.items.length === 0 ? null : (
                  <TransactionGroupCard
                    key={group.groupKey}
                    group={group}
                    groupBy={filters.groupBy}
                    isDesktop={isDesktop}
                    selectedTxIds={visibleSelectedTxIds}
                    highlightedTxId={highlightedTxId}
                    deletingTxIds={deletingTxIds}
                    categoryMap={categoryMap}
                    contactMap={contactMap}
                    filteredTransactionsLength={filteredTransactions.length}
                    onToggleSelect={toggleSelectOne}
                    onEdit={handleEdit}
                    onDelete={handleDeleteTransaction}
                    onToggleSelectAll={toggleSelectAll}
                    getChildStyle={getChildStyle}
                  />
                )
              )
            )}
          </div>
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
  }
);
TransactionListView.displayName = 'TransactionListView';

export default TransactionListView;
