import React, { useState } from 'react';
import { Sheet } from '../ui/Sheet';
import { Button } from '../ui/Button';
import { ACCOUNT_TYPE_LABELS } from '../../utils/accountHelpers';
import type { Account, AccountType } from '../../types/finance';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAccount?: Account | null;
  onSave: (payload: Omit<Account, 'id' | 'updatedAt'>, existingId?: string) => void;
}

const ACCOUNT_TYPES: AccountType[] = ['savings', 'current', 'credit_card', 'cash', 'wallet'];

const AccountForm: React.FC<{
  initialAccount?: Account | null;
  onClose: () => void;
  onSave: AccountModalProps['onSave'];
}> = ({ initialAccount, onClose, onSave }) => {
  const [name, setName] = useState(initialAccount?.name ?? '');
  const [type, setType] = useState<AccountType>(initialAccount?.type ?? 'savings');
  const [institution, setInstitution] = useState(initialAccount?.institution ?? '');
  const [balance, setBalance] = useState(
    initialAccount ? String(initialAccount.balance) : '0'
  );
  const [creditLimit, setCreditLimit] = useState(
    initialAccount?.creditLimit ? String(initialAccount.creditLimit) : ''
  );
  const [billingDay, setBillingDay] = useState(
    initialAccount?.billingDay ? String(initialAccount.billingDay) : ''
  );
  const [dueDay, setDueDay] = useState(
    initialAccount?.dueDay ? String(initialAccount.dueDay) : ''
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Account name is required.');
      return;
    }
    const parsedBalance = parseFloat(balance);
    if (!Number.isFinite(parsedBalance)) {
      setError('Please enter a valid opening balance.');
      return;
    }
    const parsedLimit = creditLimit.trim() ? parseFloat(creditLimit) : undefined;
    if (type === 'credit_card' && parsedLimit !== undefined && (!Number.isFinite(parsedLimit) || parsedLimit <= 0)) {
      setError('Credit limit must be greater than zero.');
      return;
    }
    const parsedBillingDay = billingDay.trim() ? parseInt(billingDay, 10) : undefined;
    const parsedDueDay = dueDay.trim() ? parseInt(dueDay, 10) : undefined;
    if (parsedBillingDay !== undefined && (parsedBillingDay < 1 || parsedBillingDay > 31)) {
      setError('Billing day must be between 1 and 31.');
      return;
    }
    if (parsedDueDay !== undefined && (parsedDueDay < 1 || parsedDueDay > 31)) {
      setError('Due day must be between 1 and 31.');
      return;
    }

    onSave(
      {
        name: trimmedName,
        type,
        institution: institution.trim() || undefined,
        balance: parsedBalance,
        creditLimit: type === 'credit_card' ? parsedLimit : undefined,
        billingDay: type === 'credit_card' ? parsedBillingDay : undefined,
        dueDay: type === 'credit_card' ? parsedDueDay : undefined,
      },
      initialAccount?.id
    );
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="p-2.5 rounded-lg bg-negative-tint border border-negative/30 text-xs font-semibold text-negative">
          {error}
        </p>
      )}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
          Account Name *
        </label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          placeholder="e.g. HDFC Savings, ICICI Amazon Pay CC"
          className="w-full rounded-lg border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Account Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as AccountType)}
            className="w-full rounded-lg border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          >
            {ACCOUNT_TYPES.map((t) => (
              <option key={t} value={t}>
                {ACCOUNT_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
            Institution (Optional)
          </label>
          <input
            type="text"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            placeholder="e.g. HDFC Bank, SBI, Paytm"
            className="w-full rounded-lg border border-line bg-sunken px-3.5 py-2.5 text-sm text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
          Opening Balance (INR ₹)
        </label>
        <input
          type="number"
          step="0.01"
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          className="w-full rounded-lg border border-line bg-sunken px-3.5 py-2.5 text-sm font-numeric tabular-nums text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />
        <p className="text-xs text-ink-3 mt-1">
          {type === 'credit_card'
            ? 'Enter a negative number if starting with an existing card balance due (e.g. -12000).'
            : 'Transactions and double-entry transfers are added on top of this opening balance.'}
        </p>
      </div>

      {type === 'credit_card' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-sunken border border-line">
          <div>
            <label className="block text-xs font-bold text-ink-3 mb-1">Credit Limit (₹)</label>
            <input
              type="number"
              min="1"
              step="100"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              placeholder="150000"
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-numeric text-ink-1 focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-3 mb-1">Billing Day</label>
            <input
              type="number"
              min="1"
              max="31"
              value={billingDay}
              onChange={(e) => setBillingDay(e.target.value)}
              placeholder="1"
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-numeric text-ink-1 focus:border-primary focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ink-3 mb-1">Due Day</label>
            <input
              type="number"
              min="1"
              max="31"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              placeholder="20"
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm font-numeric text-ink-1 focus:border-primary focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-line">
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {initialAccount ? 'Save Changes' : 'Add Account'}
        </Button>
      </div>
    </form>
  );
};

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  initialAccount,
  onSave,
}) => (
  <Sheet
    isOpen={isOpen}
    onClose={onClose}
    title={initialAccount ? 'Edit Account' : 'Add Account'}
    subtitle="Track bank accounts, credit cards, cash, and wallets"
    maxWidth="md"
  >
    <AccountForm
      key={initialAccount?.id ?? 'new'}
      initialAccount={initialAccount}
      onClose={onClose}
      onSave={onSave}
    />
  </Sheet>
);
