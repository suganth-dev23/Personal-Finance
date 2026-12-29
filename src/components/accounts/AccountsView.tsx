import React, { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  ArrowLeftRight,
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
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  ACCOUNT_TYPE_LABELS,
  computeLiquidBalance,
  computeNetAccountWorth,
} from '../../utils/accountHelpers';
import type { Account, AccountType } from '../../types/finance';
import { AnimatedCurrency, Button, Card, EmptyState, Money, Progress } from '../ui';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { TransactionModal } from '../transactions/TransactionModal';
import { AccountModal } from './AccountModal';
import { CreditCardUtilizationBadge } from './CreditCardUtilizationBadge';
import { SPRING_FLUID, SPRING_MICRO } from '../../lib/motion-tokens';

const TYPE_ICONS: Record<AccountType, React.ElementType> = {
  savings: Building2,
  current: Building2,
  credit_card: CreditCard,
  cash: Banknote,
  wallet: Wallet,
};

const TYPE_TINTS: Record<AccountType, { tile: string; icon: string; badge: string }> = {
  savings: {
    tile: 'bg-gradient-to-br from-primary-tint/55 via-surface to-surface border-primary/20',
    icon: 'bg-primary-tint text-primary',
    badge: 'text-primary',
  },
  current: {
    tile: 'bg-gradient-to-br from-sunken via-surface to-surface border-line',
    icon: 'bg-sunken text-ink-1',
    badge: 'text-ink-2',
  },
  credit_card: {
    tile: 'bg-gradient-to-br from-warning-tint/60 via-surface to-surface border-warning/25',
    icon: 'bg-warning-tint text-warning',
    badge: 'text-warning',
  },
  cash: {
    tile: 'bg-gradient-to-br from-positive-tint/60 via-surface to-surface border-positive/25',
    icon: 'bg-positive-tint text-positive',
    badge: 'text-positive',
  },
  wallet: {
    tile: 'bg-gradient-to-br from-reward-tint/55 via-surface to-surface border-reward/25',
    icon: 'bg-reward-tint text-reward',
    badge: 'text-reward',
  },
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
  const reduced = useReducedMotion();

  const [modalOpen, setModalOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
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
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Summary Strip + Actions (No duplicate h2; title lives in Navbar) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card variant="surface" padding="md" className="lg:col-span-3 rounded-2xl">
          <p className="text-[11px] font-semibold text-ink-3 uppercase tracking-wider">Liquid Balance</p>
          <div className="mt-1.5">
            <AnimatedCurrency value={summary.liquid} className="text-2xl font-extrabold text-ink-1" />
          </div>
          <p className="text-xs text-ink-3 mt-1">Bank, cash &amp; digital wallets</p>
        </Card>

        <Card variant="surface" padding="md" className="lg:col-span-3 rounded-2xl">
          <p className="text-[11px] font-semibold text-ink-3 uppercase tracking-wider">Credit Card Dues</p>
          <div className="mt-1.5 flex items-center gap-2 flex-wrap">
            <AnimatedCurrency
              value={summary.totalCardDebt}
              className={`text-2xl font-extrabold ${
                summary.totalCardDebt > 0 ? 'text-negative' : 'text-ink-1'
              }`}
            />
            {summary.highUtilCount > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-warning-tint text-warning border border-warning/25 text-xs font-bold">
                {summary.highUtilCount} &gt;30%
              </span>
            )}
          </div>
          <p className="text-xs text-ink-3 mt-1">Pay via Transfer (Bank → Card)</p>
        </Card>

        <Card variant="surface" padding="md" className="lg:col-span-3 rounded-2xl">
          <p className="text-[11px] font-semibold text-ink-3 uppercase tracking-wider">Net Account Worth</p>
          <div className="mt-1.5">
            <AnimatedCurrency
              value={summary.net}
              className={`text-2xl font-extrabold ${
                summary.net >= 0 ? 'text-positive' : 'text-negative'
              }`}
            />
          </div>
          <p className="text-xs text-ink-3 mt-1">Invariant under transfers</p>
        </Card>

        <div className="lg:col-span-3 flex flex-row lg:flex-col gap-2.5 justify-center">
          <Button
            variant="primary"
            className="flex-1"
            onClick={() => {
              setEditingAccount(null);
              setModalOpen(true);
            }}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Add Account
          </Button>
          <Button
            variant="secondary"
            className="flex-1"
            onClick={() => setTransferOpen(true)}
            leftIcon={<ArrowLeftRight className="w-4 h-4 text-primary" />}
          >
            Transfer
          </Button>
        </div>
      </div>

      {/* Tactile Physical Account & Card Tiles */}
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
          <AnimatePresence mode="popLayout">
            {balances.map((item) => {
              const { account, computedBalance, owedAmount, utilizationPct, transactionCount } = item;
              const Icon = TYPE_ICONS[account.type];
              const tint = TYPE_TINTS[account.type];
              const isCard = account.type === 'credit_card';
              const suffix = account.id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toUpperCase();

              return (
                <m.div
                  key={account.id}
                  layout="position"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  whileHover={reduced ? undefined : { y: -3 }}
                  transition={reduced ? { duration: 0 } : { ...SPRING_FLUID, y: SPRING_MICRO }}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 shadow-xs specular-top ${tint.tile}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tint.icon}`}>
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

                  {/* Masked Identifier Row */}
                  <div className="flex items-center justify-between text-[11px] font-numeric tracking-[0.18em] text-ink-3">
                    <span>{isCard ? '•••• •••• •••• ' : 'ACCT •••• '}{suffix}</span>
                    {isCard && account.dueDay && (
                      <span className="tracking-normal font-semibold text-warning">
                        Due {account.dueDay}th
                      </span>
                    )}
                  </div>

                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-ink-3">
                        {isCard ? 'Current Due' : 'Available Balance'}
                      </p>
                      <div className="mt-1">
                        <Money
                          value={isCard ? owedAmount : computedBalance}
                          tone={
                            isCard
                              ? owedAmount > 0
                                ? 'negative'
                                : 'positive'
                              : computedBalance < 0
                              ? 'negative'
                              : 'neutral'
                          }
                          size="lg"
                          className="font-extrabold"
                        />
                      </div>
                    </div>
                    {isCard && account.creditLimit && account.creditLimit > 0 && (
                      <CreditCardUtilizationBadge utilizationPct={utilizationPct} variant="arc" />
                    )}
                  </div>

                  {isCard && account.creditLimit && account.creditLimit > 0 && (
                    <div className="space-y-1.5">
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
                        {account.billingDay && <span>Bills {account.billingDay}th</span>}
                      </div>
                    </div>
                  )}

                  <div className="pt-3 border-t border-line/70 flex items-center justify-between text-xs text-ink-3">
                    <span>{transactionCount} ledger entries</span>
                    <span className={`font-semibold ${tint.badge}`}>
                      {isCard ? 'Credit Line' : 'Asset'}
                    </span>
                  </div>
                </m.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <AccountModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        initialAccount={editingAccount}
        onSave={handleSave}
      />

      <TransactionModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
        initialTab="transfer"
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
