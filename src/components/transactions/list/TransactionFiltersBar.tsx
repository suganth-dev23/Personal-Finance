import React, { useState, useEffect, useDeferredValue, useTransition, useCallback, useRef } from 'react';
import { Search } from 'lucide-react';
import { Category, TransactionType } from '../../../types/finance';
import { Card } from '../../ui';
import { DateRangeMode, GroupByMode, TransactionFilters } from './types';

export interface TransactionFiltersBarProps {
  totalCount: number;
  categories: Category[];
  distinctPersons: string[];
  filters: TransactionFilters;
  onSearchChange: (deferredQuery: string) => void;
  onUpdateFilters: (patch: Partial<TransactionFilters>) => void;
}

const SELECT_CLS =
  'w-full py-1.5 px-2.5 bg-sunken border border-line rounded-xl text-xs font-medium text-ink-1 focus:outline-none';
const ACTIVE_CHIP_CLS =
  'bg-slate-900 text-white dark:bg-sunken dark:text-reward dark:border dark:border-reward/40 shadow-xs';
const INACTIVE_CHIP_CLS = 'bg-sunken text-ink-2 hover:bg-line';

const PAYMENT_METHODS = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Wallet',
  'Other',
];

export const TransactionFiltersBar: React.FC<TransactionFiltersBarProps> = React.memo(
  function TransactionFiltersBar({
    totalCount,
    categories,
    distinctPersons,
    filters,
    onSearchChange,
    onUpdateFilters,
  }) {
    const [queryInput, setQueryInput] = useState('');
    const deferredQuery = useDeferredValue(queryInput);
    const [isPending, startTransition] = useTransition();
    const lastSentQueryRef = useRef('');

    useEffect(() => {
      if (deferredQuery === lastSentQueryRef.current) return;
      lastSentQueryRef.current = deferredQuery;
      startTransition(() => {
        onSearchChange(deferredQuery);
      });
    }, [deferredQuery, onSearchChange]);

    const applyFilter = useCallback(
      (patch: Partial<TransactionFilters>) => {
        startTransition(() => {
          onUpdateFilters(patch);
        });
      },
      [onUpdateFilters]
    );

    const { selectedType, selectedMethod, dateRange, selectedPerson, selectedCategory, selectedSource, groupBy } =
      filters;

    return (
      <Card
        variant="surface"
        padding="none"
        className="rounded-2xl p-3.5 sm:p-6 space-y-3 sm:space-y-4"
        aria-busy={isPending || undefined}
      >
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={queryInput}
            onChange={e => setQueryInput(e.target.value)}
            placeholder="Search by note, person, merchant, category, or amount..."
            className="w-full pl-10 pr-4 py-2.5 bg-sunken border border-line rounded-2xl text-xs text-ink-1 placeholder-ink-3 focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {queryInput && (
            <button
              type="button"
              onClick={() => setQueryInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-ink-3 hover:text-ink-1"
            >
              Clear
            </button>
          )}
        </div>

        {/* Quick Filter Chips */}
        <div
          className={`flex items-center gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar text-xs transition-opacity ${
            isPending ? 'opacity-80' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => applyFilter({ selectedType: 'all', selectedMethod: 'all' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedType === 'all' && selectedMethod === 'all' ? ACTIVE_CHIP_CLS : INACTIVE_CHIP_CLS
            }`}
          >
            All ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => applyFilter({ selectedType: selectedType === 'debit' ? 'all' : 'debit' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedType === 'debit' ? 'bg-negative text-white shadow-xs' : INACTIVE_CHIP_CLS
            }`}
          >
            Expenses
          </button>
          <button
            type="button"
            onClick={() => applyFilter({ selectedType: selectedType === 'credit' ? 'all' : 'credit' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedType === 'credit'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 hover:bg-emerald-100'
            }`}
          >
            Income
          </button>
          <button
            type="button"
            onClick={() => applyFilter({ selectedMethod: selectedMethod === 'UPI' ? 'all' : 'UPI' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedMethod === 'UPI' ? ACTIVE_CHIP_CLS : INACTIVE_CHIP_CLS
            }`}
          >
            UPI
          </button>
          <button
            type="button"
            onClick={() => applyFilter({ selectedMethod: selectedMethod === 'cards' ? 'all' : 'cards' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedMethod === 'cards' ? ACTIVE_CHIP_CLS : INACTIVE_CHIP_CLS
            }`}
          >
            Cards
          </button>
          <button
            type="button"
            onClick={() => applyFilter({ selectedMethod: selectedMethod === 'Cash' ? 'all' : 'Cash' })}
            className={`px-3 py-1.5 rounded-full font-semibold whitespace-nowrap transition-colors press ${
              selectedMethod === 'Cash' ? ACTIVE_CHIP_CLS : INACTIVE_CHIP_CLS
            }`}
          >
            Cash
          </button>
        </div>

        {/* Filter Dropdowns */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 pt-2 border-t border-line">
          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Timeframe</label>
            <select
              value={dateRange}
              onChange={e => applyFilter({ dateRange: e.target.value as DateRangeMode })}
              className={SELECT_CLS}
            >
              <option value="all">All Time</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="custom">Custom Range</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Person</label>
            <select
              value={selectedPerson}
              onChange={e => applyFilter({ selectedPerson: e.target.value })}
              className={SELECT_CLS}
            >
              <option value="all">All People</option>
              {distinctPersons.map(p => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
              <option value="none">Unspecified (—)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Category</label>
            <select
              value={selectedCategory}
              onChange={e => applyFilter({ selectedCategory: e.target.value })}
              className={SELECT_CLS}
            >
              <option value="all">All Categories</option>
              {categories.map(c => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Type</label>
            <select
              value={selectedType}
              onChange={e => applyFilter({ selectedType: e.target.value as 'all' | TransactionType })}
              className={SELECT_CLS}
            >
              <option value="all">All Types</option>
              <option value="debit">Expenses Only</option>
              <option value="credit">Income Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Method</label>
            <select
              value={selectedMethod}
              onChange={e => applyFilter({ selectedMethod: e.target.value })}
              className={SELECT_CLS}
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHODS.map(method => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Source</label>
            <select
              value={selectedSource}
              onChange={e => applyFilter({ selectedSource: e.target.value })}
              className={SELECT_CLS}
            >
              <option value="all">All Sources</option>
              <option value="manual">Manual Entry</option>
              <option value="pdf">PDF Statement</option>
              <option value="csv">CSV Statement</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-3 mb-1">Group View</label>
            <select
              value={groupBy}
              onChange={e => applyFilter({ groupBy: e.target.value as GroupByMode })}
              className={SELECT_CLS}
            >
              <option value="none">Flat List</option>
              <option value="month">Group by Month</option>
              <option value="year">Group by Year</option>
            </select>
          </div>
        </div>

        {/* Custom Date Range Picker when active */}
        {dateRange === 'custom' && (
          <div className="flex items-center gap-3 pt-2 border-t border-line text-xs">
            <span className="text-ink-3 font-medium">Custom Range:</span>
            <input
              type="date"
              value={filters.customStartDate}
              onChange={e => applyFilter({ customStartDate: e.target.value })}
              className="px-2.5 py-1 bg-sunken border border-line rounded-xl text-ink-1 text-xs"
            />
            <span className="text-ink-3">to</span>
            <input
              type="date"
              value={filters.customEndDate}
              onChange={e => applyFilter({ customEndDate: e.target.value })}
              className="px-2.5 py-1 bg-sunken border border-line rounded-xl text-ink-1 text-xs"
            />
          </div>
        )}
      </Card>
    );
  }
);
TransactionFiltersBar.displayName = 'TransactionFiltersBar';
