import type { Account, AccountType, PaymentMethod, Transaction } from '../types/finance';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  savings: 'Savings Account',
  current: 'Current Account',
  credit_card: 'Credit Card',
  cash: 'Cash',
  wallet: 'Digital Wallet',
};

export interface DefaultAccountTemplate {
  id: string;
  name: string;
  type: AccountType;
  paymentMethods: PaymentMethod[];
  creditLimit?: number;
  billingDay?: number;
  dueDay?: number;
  institution?: string;
}

export const DEFAULT_ACCOUNT_TEMPLATES: readonly DefaultAccountTemplate[] = [
  {
    id: 'acct-savings-primary',
    name: 'Primary Savings',
    type: 'savings',
    paymentMethods: ['UPI', 'Debit Card', 'Net Banking', 'Bank Transfer', 'Cheque', 'Other'],
    institution: 'Bank Account',
  },
  {
    id: 'acct-credit-card-primary',
    name: 'Credit Card',
    type: 'credit_card',
    paymentMethods: ['Credit Card'],
    creditLimit: 100000,
    billingDay: 1,
    dueDay: 20,
    institution: 'Card Issuer',
  },
  {
    id: 'acct-cash',
    name: 'Cash',
    type: 'cash',
    paymentMethods: ['Cash'],
  },
  {
    id: 'acct-wallet',
    name: 'Digital Wallet',
    type: 'wallet',
    paymentMethods: ['Wallet'],
  },
];

export function defaultAccountIdForPaymentMethod(method: PaymentMethod): string {
  for (const tpl of DEFAULT_ACCOUNT_TEMPLATES) {
    if (tpl.paymentMethods.includes(method)) return tpl.id;
  }
  return 'acct-savings-primary';
}

export function resolveTransactionAccountId(
  tx: Pick<Transaction, 'accountId' | 'paymentMethod'>,
  accounts: readonly Account[]
): string | undefined {
  if (tx.accountId && accounts.some((a) => a.id === tx.accountId && !a.deletedAt)) {
    return tx.accountId;
  }
  const preferredId = defaultAccountIdForPaymentMethod(tx.paymentMethod);
  if (accounts.some((a) => a.id === preferredId && !a.deletedAt)) {
    return preferredId;
  }
  const fallbackType: AccountType =
    tx.paymentMethod === 'Credit Card'
      ? 'credit_card'
      : tx.paymentMethod === 'Cash'
      ? 'cash'
      : tx.paymentMethod === 'Wallet'
      ? 'wallet'
      : 'savings';
  return accounts.find((a) => a.type === fallbackType && !a.deletedAt)?.id;
}

/**
 * Lossless startup migration: seeds default accounts corresponding to existing
 * paymentMethod values without duplicating or overwriting user-created accounts.
 */
export function seedAccountsFromTransactions(
  transactions: readonly Transaction[],
  existingAccounts: readonly Account[]
): { accounts: Account[]; created: Account[] } {
  const existingIds = new Set(existingAccounts.map((a) => a.id));
  const usedMethods = new Set<PaymentMethod>();
  for (const tx of transactions) {
    if (tx.paymentMethod) usedMethods.add(tx.paymentMethod);
  }
  // Always ensure at least Primary Savings exists when seeding.
  if (usedMethods.size === 0) {
    usedMethods.add('UPI');
  }

  const now = new Date().toISOString();
  const created: Account[] = [];

  for (const tpl of DEFAULT_ACCOUNT_TEMPLATES) {
    const isNeeded =
      tpl.id === 'acct-savings-primary' || tpl.paymentMethods.some((pm) => usedMethods.has(pm));
    if (isNeeded && !existingIds.has(tpl.id)) {
      const account: Account = {
        id: tpl.id,
        name: tpl.name,
        type: tpl.type,
        balance: 0,
        creditLimit: tpl.creditLimit,
        billingDay: tpl.billingDay,
        dueDay: tpl.dueDay,
        institution: tpl.institution,
        updatedAt: now,
      };
      created.push(account);
      existingIds.add(account.id);
    }
  }

  return {
    accounts: created.length > 0 ? [...existingAccounts, ...created] : [...existingAccounts],
    created,
  };
}

export interface ComputedAccountBalance {
  account: Account;
  openingBalance: number;
  computedBalance: number;
  owedAmount: number;
  utilizationPct: number;
  isHighUtilization: boolean;
  isCriticalUtilization: boolean;
  transactionCount: number;
}

/**
 * Computes double-entry live account balances from opening balances + transactions.
 * Transfers (kind === 'transfer') subtract from `accountId` and add to `toAccountId`,
 * keeping total net worth strictly invariant.
 */
export function computeAccountBalances(
  accounts: readonly Account[],
  transactions: readonly Transaction[]
): ComputedAccountBalance[] {
  const activeAccounts = accounts.filter((a) => !a.deletedAt);
  const balanceMap = new Map<string, number>();
  const countMap = new Map<string, number>();

  for (const acct of activeAccounts) {
    balanceMap.set(acct.id, Number.isFinite(acct.balance) ? acct.balance : 0);
    countMap.set(acct.id, 0);
  }

  for (const tx of transactions) {
    const amount = Number.isFinite(tx.amount) ? tx.amount : 0;
    if (amount <= 0) continue;

    if (tx.kind === 'transfer') {
      const fromId = tx.accountId ?? resolveTransactionAccountId(tx, activeAccounts);
      const toId = tx.toAccountId;
      if (fromId && balanceMap.has(fromId)) {
        balanceMap.set(fromId, (balanceMap.get(fromId) ?? 0) - amount);
        countMap.set(fromId, (countMap.get(fromId) ?? 0) + 1);
      }
      if (toId && balanceMap.has(toId) && toId !== fromId) {
        balanceMap.set(toId, (balanceMap.get(toId) ?? 0) + amount);
        countMap.set(toId, (countMap.get(toId) ?? 0) + 1);
      }
      continue;
    }

    const acctId = resolveTransactionAccountId(tx, activeAccounts);
    if (acctId && balanceMap.has(acctId)) {
      const delta = tx.type === 'credit' ? amount : -amount;
      balanceMap.set(acctId, (balanceMap.get(acctId) ?? 0) + delta);
      countMap.set(acctId, (countMap.get(acctId) ?? 0) + 1);
    }
  }

  return activeAccounts.map((account) => {
    const openingBalance = Number.isFinite(account.balance) ? account.balance : 0;
    const computedBalance = Number((balanceMap.get(account.id) ?? openingBalance).toFixed(2));
    const owedAmount = account.type === 'credit_card' ? Math.max(0, -computedBalance) : 0;
    const limit = account.creditLimit && account.creditLimit > 0 ? account.creditLimit : 0;
    const utilizationPct =
      account.type === 'credit_card' && limit > 0
        ? Number(((owedAmount / limit) * 100).toFixed(1))
        : 0;
    return {
      account,
      openingBalance,
      computedBalance,
      owedAmount,
      utilizationPct,
      isHighUtilization: account.type === 'credit_card' && utilizationPct > 30,
      isCriticalUtilization: account.type === 'credit_card' && utilizationPct >= 75,
      transactionCount: countMap.get(account.id) ?? 0,
    };
  });
}

export function computeNetAccountWorth(balances: readonly ComputedAccountBalance[]): number {
  let sum = 0;
  for (const b of balances) {
    sum += b.computedBalance;
  }
  return Number(sum.toFixed(2));
}

export function computeLiquidBalance(balances: readonly ComputedAccountBalance[]): number {
  let sum = 0;
  for (const b of balances) {
    if (b.account.type !== 'credit_card') {
      sum += b.computedBalance;
    }
  }
  return Number(sum.toFixed(2));
}
