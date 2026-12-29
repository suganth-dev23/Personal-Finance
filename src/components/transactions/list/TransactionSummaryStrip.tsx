import React from 'react';
import { Download, Plus, Receipt, Search } from 'lucide-react';
import { Button, Card, Money, Stat } from '../../ui';

export interface TransactionSummaryStripProps {
  filteredCount: number;
  totalCount: number;
  filteredIncome: number;
  filteredExpense: number;
  filteredNet: number;
  onExportCsv: () => void;
  onOpenAddModal: () => void;
}

export const TransactionSummaryStrip: React.FC<TransactionSummaryStripProps> = React.memo(
  function TransactionSummaryStrip({
    filteredCount,
    totalCount,
    filteredIncome,
    filteredExpense,
    filteredNet,
    onExportCsv,
    onOpenAddModal,
  }) {
    return (
      <>
        {/* Hero Overview: Mineral Card with Gold Ledger Highlight */}
        <Card variant="hero" padding="none" className="rounded-2xl text-ink-1 p-4 sm:p-8">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <Receipt className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                  TRANSACTION JOURNAL & LEDGER
                </span>
              </div>
              <p className="text-xs text-ink-3 mb-1">
                Net Operational Cash Flow
              </p>
              <div className="flex items-baseline gap-3">
                <Money
                  value={filteredNet}
                  sign="always"
                  tone={filteredNet >= 0 ? 'positive' : 'negative'}
                  size="display"
                />
                <span
                  className={`text-sm font-semibold ${
                    filteredNet >= 0 ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {filteredNet >= 0 ? 'net positive' : 'net outflow'}
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-3">
                {filteredCount} of {totalCount} entries matching filters •{' '}
                <Money value={filteredIncome} tone="positive" size="xs" sign="always" /> in /{' '}
                <Money value={filteredExpense} tone="expense" size="xs" sign="always" /> out
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="md"
                onClick={onExportCsv}
                title="Export filtered transactions to CSV"
                leftIcon={<Download className="h-4 w-4" />}
              >
                <span className="hidden xs:inline">Export CSV</span>
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={onOpenAddModal}
                leftIcon={<Plus className="h-4 w-4 stroke-[2.5]" />}
                className="hidden sm:inline-flex"
              >
                New Transaction
              </Button>
            </div>
          </div>

          {/* 4-column summary strip */}
          <div className="mt-4 sm:mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 pt-4 sm:pt-6 border-t border-line">
            <Card variant="sunken" padding="sm" className="rounded-xl sm:rounded-2xl">
              <Stat
                label="Total Inflow"
                value={filteredIncome}
                moneyProps={{ tone: 'positive', sign: 'always', size: 'lg' }}
              />
            </Card>

            <Card variant="sunken" padding="sm" className="rounded-xl sm:rounded-2xl">
              <Stat
                label="Total Outflow"
                value={filteredExpense}
                moneyProps={{ tone: 'expense', sign: 'auto', size: 'lg' }}
              />
            </Card>

            <Card variant="sunken" padding="sm" className="rounded-xl sm:rounded-2xl">
              <Stat
                label="Entries Shown"
                value={String(filteredCount)}
              />
            </Card>

            <Card variant="sunken" padding="sm" className="rounded-xl sm:rounded-2xl">
              <Stat
                label="Ledger Velocity"
                value={filteredNet}
                moneyProps={{
                  tone: filteredNet >= 0 ? 'positive' : 'negative',
                  sign: 'always',
                  size: 'lg',
                }}
              />
            </Card>
          </div>
        </Card>

        {/* Section Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-ink-1 tracking-tight">
              All Transactions
            </h3>
            <p className="text-xs sm:text-xs text-ink-3">
              Search, filter, or group by month &amp; year
            </p>
          </div>
          <span className="text-xs font-semibold text-ink-3">
            {filteredCount} of {totalCount} records
          </span>
        </div>
      </>
    );
  }
);
TransactionSummaryStrip.displayName = 'TransactionSummaryStrip';

export interface TransactionEmptyStateProps {
  hasTransactions: boolean;
  onOpenAddModal: () => void;
}

export const TransactionEmptyState: React.FC<TransactionEmptyStateProps> = React.memo(
  function TransactionEmptyState({ hasTransactions, onOpenAddModal }) {
    return (
      <Card variant="surface" padding="lg" className="rounded-2xl p-12 text-center">
        <div className="w-12 h-12 rounded-full bg-sunken flex items-center justify-center mx-auto text-ink-3">
          <Search className="w-5 h-5" />
        </div>
        <h3 className="mt-3 text-sm font-bold text-ink-1">
          {!hasTransactions ? 'No transactions yet' : 'No transactions match your filters'}
        </h3>
        <p className="text-xs text-ink-3 mt-1 max-w-sm mx-auto">
          {!hasTransactions
            ? 'Start by recording your first expense or importing a bank statement.'
            : 'Try clearing your search query, adjusting the timeframe, or changing the person/category filter.'}
        </p>
        {!hasTransactions && (
          <div className="mt-4 flex justify-center">
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenAddModal}
              leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
            >
              Add First Transaction
            </Button>
          </div>
        )}
      </Card>
    );
  }
);
TransactionEmptyState.displayName = 'TransactionEmptyState';
