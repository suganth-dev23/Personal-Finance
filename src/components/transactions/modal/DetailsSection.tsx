import React from 'react';
import { CalendarClock, Sparkles } from 'lucide-react';
import { Account, Category, PaymentMethod } from '../../../types/finance';
import { todayLocal } from '../../../utils/date';
import { PAYMENT_METHODS } from './types';

interface DetailsSectionProps {
  description: string;
  onDescriptionChange: (value: string) => void;
  onDescriptionBlur: () => void;
  onAutoCategorize: () => void;
  person: string;
  onPersonChange: (value: string) => void;
  personSuggestions: string[];
  category: string;
  onCategoryChange: (value: string) => void;
  categories: Category[];
  date: string;
  onDateChange: (value: string) => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (value: PaymentMethod) => void;
  referenceId: string;
  onReferenceIdChange: (value: string) => void;
  accounts?: Account[];
  accountId?: string;
  onAccountIdChange?: (value: string) => void;
  toAccountId?: string;
  onToAccountIdChange?: (value: string) => void;
  isTransfer?: boolean;
}

export const DetailsSection: React.FC<DetailsSectionProps> = ({
  description,
  onDescriptionChange,
  onDescriptionBlur,
  onAutoCategorize,
  person,
  onPersonChange,
  personSuggestions,
  category,
  onCategoryChange,
  categories,
  date,
  onDateChange,
  paymentMethod,
  onPaymentMethodChange,
  referenceId,
  onReferenceIdChange,
  accounts = [],
  accountId = '',
  onAccountIdChange,
  toAccountId = '',
  onToAccountIdChange,
  isTransfer = false,
}) => {
  const activeAccounts = accounts.filter((a) => !a.deletedAt);

  return (
    <>
      {/* Account selectors for double-entry transfers or single-account ledger entries */}
      {activeAccounts.length > 0 && onAccountIdChange && (
        <div className={`grid grid-cols-1 ${isTransfer ? 'sm:grid-cols-2' : ''} gap-4`}>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
              {isTransfer ? 'From Account *' : 'Account'}
            </label>
            <select
              value={accountId}
              onChange={(e) => onAccountIdChange(e.target.value)}
              className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            >
              <option value="">Auto (from payment method)</option>
              {activeAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          {isTransfer && onToAccountIdChange && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
                To Account *
              </label>
              <select
                value={toAccountId}
                onChange={(e) => onToAccountIdChange(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              >
                <option value="">Select destination account</option>
                {activeAccounts
                  .filter((a) => a.id !== accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Description & Auto-categorize */}
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3">
            Description / Merchant *
          </label>
          {description && (
            <button
              type="button"
              onClick={onAutoCategorize}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              <span>Auto-categorize</span>
            </button>
          )}
        </div>
        <input
          type="text"
          required
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          onBlur={onDescriptionBlur}
          placeholder="e.g. Swiggy, Zepto, HDFC Salary, Rent, Uber"
          className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
      </div>

      {/* Person (optional) - Autocomplete / Combobox */}
      <div>
        <div className="flex justify-between items-center mb-1.5">
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3">
            Person (optional)
          </label>
          {personSuggestions.length > 0 && (
            <span className="text-xs font-medium text-ink-3">Type or pick from history</span>
          )}
        </div>
        <input
          type="text"
          list="person-suggestions-list"
          value={person}
          onChange={(e) => onPersonChange(e.target.value)}
          placeholder="e.g. Amit, Landlord, Zomato, Mom"
          className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        <datalist id="person-suggestions-list">
          {personSuggestions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </div>

      {/* Category & Date in 2 cols */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Date
          </label>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => onDateChange(e.target.value)}
            className="font-numeric tabular-nums w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
          {date > todayLocal() && (
            <div className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span>Scheduled for {date} (Future-dated transaction)</span>
            </div>
          )}
        </div>
      </div>

      {/* Payment Method & Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Payment Method
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => onPaymentMethodChange(e.target.value as PaymentMethod)}
            className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Reference / UPI ID (Optional)
          </label>
          <input
            type="text"
            value={referenceId}
            onChange={(e) => onReferenceIdChange(e.target.value)}
            placeholder="e.g. UPI-19827361"
            className="w-full rounded-xl border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </div>
    </>
  );
};
