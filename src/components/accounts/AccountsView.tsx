import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CreditCard,
  Edit2,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useAccountBalances } from '../../store/hooks';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useToast } from '../../context/ToastContext';
import {
  ACCOUNT_TYPE_LABELS,
  computeLiquidBalance,
  computeNetAccountWorth,
} from '../../utils/accountHelpers';
import type { Account, AccountType } from '../../types/finance';
import { Button, Card, EmptyState, Money, Progress } from '../ui';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { AccountModal } from './AccountModal';
import { CreditCardUtilizationBadge } from './CreditCardUtilizationBadge';

const TYPE_ICONS: Record<AccountType, React.ElementType> = {
  savings: Building2,
  current: Building2,
  credit_card: CreditCard,
  cash: Banknote,
  wallet: Wallet,
};

export const AccountsView: React.FC = () => {
  const { addAccount, updateAccount, deleteAccount } = useFinanceStore(
    useShallow((s) => ({
      addAccount: s.addAccount,
      updateAccount: s.updateAccount,
      deleteAccount: s.deleteAccount,
    }))
  );
  const { showToast } = useToast();
  const balances = useAccountBalances();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const summary = useMemo(() => {
    const liquid = computeLiquidBalance(balances);
    const net = computeNetAccountWorth(balances);
    const totalCardDebt = balances
      .filter((b) => b.account.type === 'credit_card')
      .reduce((acc, b) => acc + b.owedAmount, 0);
    const highUtilCount = balances.filter((b) => b.isHighUtilization).length;
    return { liquid, net, totalCardDebt, highUtilCount };
  }, [balances]);

  const handleSave = (payload: Omit<Account, 'id' | 'updatedAt'>, existingId?: string) => {
    if (existingId) {
      updateAccount(existingId, payload);
      showToast('success', 'Account Updated', `${payload.name} has been updated.`);
    } else {
      addAccount(payload);
      showToast('success', 'Account Added', `${payload.name} is now tracked in your ledger.`);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-ink-1 tracking-tight">
            Accounts &amp; Cards
          </h2>
          <p className="text-xs sm:text-sm text-ink-3 mt-0.5">
            Double-entry balances across savings, current, credit cards, cash &amp; wallets
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setEditingAccount(null);
            setModalOpen(true);
          }}
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Account
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card variant="surface" padding="md" className="rounded-xl">
          <p className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Liquid Balance</p>
          <div className="mt-1.5">
            <Money value={summary.liquid} size="lg" className="font-extrabold text-ink-1" />
          </div>
          <p className="text-xs text-ink-3 mt-1">Bank, cash &amp; digital wallets</p>
        </Card>

        <Card variant="surface" padding="md" className="rounded-xl">
          <p className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Credit Card Dues</p>
          <div className="mt-1.5 flex items-center gap-2">
            <Money
              value={summary.totalCardDebt}
              tone={summary.totalCardDebt > 0 ? 'negative' : 'neutral'}
              size="lg"
              className="font-extrabold"
            />
            {summary.highUtilCount > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-warning/15 text-warning text-xs font-bold">
                {summary.highUtilCount} &gt;30%
              </span>
            )}
          </div>
          <p className="text-xs text-ink-3 mt-1">Reduce via Transfer (Savings → Card)</p>
        </Card>

        <Card variant="surface" padding="md" className="rounded-xl">
          <p className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Net Account Worth</p>
          <div className="mt-1.5">
            <Money
              value={summary.net}
              tone={summary.net >= 0 ? 'positive' : 'negative'}
              size="lg"
              className="font-extrabold"
            />
          </div>
          <p className="text-xs text-ink-3 mt-1">Invariant under internal transfers</p>
        </Card>
      </div>

      {/* Accounts Grid */}
      {balances.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No accounts yet"
          description="Add your bank accounts, credit cards, and cash wallets to track double-entry transfers and card utilization."
          actionLabel="Add First Account"
          onAction={() => {
            setEditingAccount(null);
            setModalOpen(true);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {balances.map((item) => {
            const { account, computedBalance, owedAmount, utilizationPct, transactionCount } = item;
            const Icon = TYPE_ICONS[account.type];
            const isCard = account.type === 'credit_card';

            return (
              <Card
                key={account.id}
                variant="surface"
                padding="md"
                className="rounded-xl flex flex-col justify-between gap-4 border border-line"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCard ? 'bg-warning/15 text-warning' : 'bg-primary-tint text-primary'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-ink-1 truncate">{account.name}</h3>
                      <p className="text-xs text-ink-3 truncate">
                        {ACCOUNT_TYPE_LABELS[account.type]}
                        {account.institution ? ` · ${account.institution}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAccount(account);
                        setModalOpen(true);
                      }}
                      aria-label={`Edit ${account.name}`}
                      className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(account)}
                      aria-label={`Delete ${account.name}`}
                      className="p-1.5 rounded-lg text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-ink-3">
                    {isCard ? 'Current Due' : 'Available Balance'}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 flex-wrap">
                    <Money
                      value={isCard ? owedAmount : computedBalance}
                      tone={isCard ? (owedAmount > 0 ? 'negative' : 'positive') : computedBalance < 0 ? 'negative' : 'neutral'}
                      size="lg"
                      className="font-extrabold"
                    />
                    {isCard && <CreditCardUtilizationBadge utilizationPct={utilizationPct} />}
                  </div>

                  {isCard && account.creditLimit && account.creditLimit > 0 && (
                    <div className="mt-3 space-y-1.5">
                      <Progress
                        value={owedAmount}
                        max={account.creditLimit}
                        size="sm"
                        tone={utilizationPct >= 75 ? 'negative' : utilizationPct > 30 ? 'warning' : 'positive'}
                        glow={false}
                      />
                      <div className="flex items-center justify-between text-xs text-ink-3 font-numeric">
                        <span>
                          Limit: <Money value={account.creditLimit} size="xs" tone="neutral" sign="never" />
                        </span>
                        {account.dueDay && <span>Due: {account.dueDay}th</span>}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-line flex items-center justify-between text-xs text-ink-3">
                  <span>{transactionCount} ledger entries</span>
                  {account.billingDay && isCard && <span>Bills {account.billingDay}th</span>}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <AccountModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialAccount={editingAccount}
        onSave={handleSave}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Account?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your accounts list? Existing transactions remain preserved in your ledger.`
            : ''
        }
        confirmLabel="Delete Account"
        variant="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteAccount(deleteTarget.id);
            showToast('info', 'Account Deleted', `${deleteTarget.name} was removed.`);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
};
