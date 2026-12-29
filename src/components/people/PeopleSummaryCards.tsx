import React from 'react';
import { History, UserPlus, Users } from 'lucide-react';
import { Money } from '../ui';
import { PeopleTab } from './peopleHelpers';

interface PeopleSummaryCardsProps {
  netOverall: number;
  totalOwedToMe: number;
  totalIOwe: number;
  activeContactsCount: number;
  settledContactsCount: number;
  settlementsCount: number;
  activeTab: PeopleTab;
  onTabChange: (tab: PeopleTab) => void;
  onAddContact: () => void;
}

export const PeopleSummaryCards: React.FC<PeopleSummaryCardsProps> = ({
  netOverall,
  totalOwedToMe,
  totalIOwe,
  activeContactsCount,
  settledContactsCount,
  settlementsCount,
  activeTab,
  onTabChange,
  onAddContact,
}) => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-surface text-ink-1 p-4 sm:p-8 border border-line shadow-sm">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
              <Users className="h-4 w-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
              PEOPLE &amp; SHARED BALANCES
            </span>
          </div>
          <p className="text-xs text-ink-3 mb-1">
            Net Peer Aggregate Balance
          </p>
          <div className="flex items-baseline gap-3">
            <Money value={netOverall} size="2xl" tone={netOverall >= 0 ? 'positive' : 'negative'} sign="always" />
            <span
              className={`text-sm font-semibold ${
                netOverall > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : netOverall < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-ink-3'
              }`}
            >
              {netOverall > 0 ? 'in your favor' : netOverall < 0 ? 'you owe overall' : 'all accounts square'}
            </span>
          </div>
          <p className="mt-2 text-xs text-ink-3">
            {activeContactsCount} active peer accounts with open balances • {settledContactsCount} friends settled
          </p>
        </div>

        {/* Tab Switcher & CTA */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center bg-sunken p-1 rounded-2xl text-xs font-bold border border-line">
            <button
              onClick={() => onTabChange('contacts')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-colors ${
                activeTab === 'contacts'
                  ? 'bg-surface text-ink-1 shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Contacts</span>
            </button>

            <button
              onClick={() => onTabChange('history')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl transition-colors ${
                activeTab === 'history'
                  ? 'bg-surface text-ink-1 shadow-xs'
                  : 'text-ink-3 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 text-emerald-600" />
              <span>History</span>
              {settlementsCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs">
                  {settlementsCount}
                </span>
              )}
            </button>
          </div>

          <button
            onClick={onAddContact}
            className="inline-flex items-center gap-2 rounded-xl bg-primary hover:opacity-95 text-on-primary px-5 py-3 text-sm font-bold shadow-sm transition-colors active:scale-[0.98]"
          >
            <UserPlus className="h-4 w-4 stroke-[2.5]" />
            <span>Add Person</span>
          </button>
        </div>
      </div>

      {/* 4-column summary strip */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-line">
        <div className="rounded-2xl bg-sunken p-3.5 border border-line">
          <span className="text-xs text-ink-3">You Are Owed</span>
          <div className="mt-0.5">
            <Money value={totalOwedToMe} size="lg" tone="positive" sign="always" />
          </div>
        </div>

        <div className="rounded-2xl bg-sunken p-3.5 border border-line">
          <span className="text-xs text-ink-3">You Owe</span>
          <div className="mt-0.5">
            <Money value={-totalIOwe} size="lg" tone="negative" sign="always" />
          </div>
        </div>

        <div className="rounded-2xl bg-sunken p-3.5 border border-line">
          <span className="text-xs text-ink-3">Active Contacts</span>
          <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">
            {activeContactsCount}
          </p>
        </div>

        <div className="rounded-2xl bg-sunken p-3.5 border border-line">
          <span className="text-xs text-ink-3">Settled All Square</span>
          <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">
            {settledContactsCount}
          </p>
        </div>
      </div>
    </div>
  );
};
