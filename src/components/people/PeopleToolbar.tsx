import React from 'react';
import { Search, UserPlus } from 'lucide-react';
import { PeopleFilterType } from './peopleHelpers';

interface PeopleToolbarProps {
  activeContactsCount: number;
  searchQuery: string;
  filterType: PeopleFilterType;
  onSearchChange: (value: string) => void;
  onFilterChange: (filter: PeopleFilterType) => void;
  onAddContact: () => void;
}

export const PeopleToolbar: React.FC<PeopleToolbarProps> = ({
  activeContactsCount,
  searchQuery,
  filterType,
  onSearchChange,
  onFilterChange,
  onAddContact,
}) => {
  return (
    <>
      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-ink-1 tracking-tight">
            Friends &amp; Shared Balances
          </h3>
          <p className="text-xs text-ink-3">
            Track individual IOUs, link bank repayments, and settle up
          </p>
        </div>
        <span className="text-xs font-semibold text-ink-3">
          {activeContactsCount} active debts
        </span>
      </div>

      {/* Action Bar & Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface p-4 sm:p-5 rounded-2xl border border-line shadow-sm">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-ink-3 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Search by name or notes..."
            className="w-full pl-9 pr-4 py-2 bg-sunken border border-line rounded-xl text-xs font-medium text-ink-1 focus:outline-none"
          />
        </div>

        {/* Filter Pills + Add Contact Button */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center gap-1 bg-sunken p-1 rounded-xl text-xs border border-line overflow-x-auto no-scrollbar max-w-[calc(100%-80px)] sm:max-w-none">
            <button
              onClick={() => onFilterChange('all')}
              className={`px-2.5 py-1 rounded-xl font-bold transition-colors whitespace-nowrap ${
                filterType === 'all'
                  ? 'bg-surface text-ink-1 shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Friends
            </button>
            <button
              onClick={() => onFilterChange('they_owe_me')}
              className={`px-2.5 py-1 rounded-xl font-bold transition-colors whitespace-nowrap ${
                filterType === 'they_owe_me'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Owes You
            </button>
            <button
              onClick={() => onFilterChange('i_owe_them')}
              className={`px-2.5 py-1 rounded-xl font-bold transition-colors whitespace-nowrap ${
                filterType === 'i_owe_them'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              You Owe
            </button>
            <button
              onClick={() => onFilterChange('settled')}
              className={`px-2.5 py-1 rounded-xl font-bold transition-colors whitespace-nowrap ${
                filterType === 'settled'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Settled
            </button>
          </div>

          <button
            onClick={onAddContact}
            className="flex items-center gap-1.5 px-3.5 sm:px-5 py-2 sm:py-2.5 bg-primary hover:opacity-95 text-on-primary shadow-xs font-bold rounded-xl text-xs sm:text-sm shadow-sm transition-colors active:scale-95 whitespace-nowrap flex-shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Add Person</span>
            <span className="xs:hidden">Add</span>
          </button>
        </div>
      </div>
    </>
  );
};
