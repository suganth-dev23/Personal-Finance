import type { StateCreator } from 'zustand';
import { addTombstone } from '../../utils/db';
import type { Account } from '../../types/finance';
import { scheduleArrayPersist } from '../persistence';
import type { AccountsSlice, FinanceStore } from '../types';

export const createAccountsSlice: StateCreator<FinanceStore, [], [], AccountsSlice> = (set, get) => ({
  accounts: [],

  addAccount: (acct) => {
    const id = `acct-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newAccount: Account = {
      ...acct,
      id,
      balance: Number.isFinite(acct.balance) ? acct.balance : 0,
      updatedAt: new Date().toISOString(),
    };
    const next = [...get().accounts, newAccount];
    set({ accounts: next });
    scheduleArrayPersist('accounts', next);
    return newAccount;
  },

  updateAccount: (id, patch) => {
    const now = new Date().toISOString();
    const next = get().accounts.map((a) =>
      a.id === id
        ? {
            ...a,
            ...patch,
            id,
            balance:
              patch.balance !== undefined
                ? Number.isFinite(patch.balance)
                  ? patch.balance
                  : a.balance
                : a.balance,
            updatedAt: now,
          }
        : a
    );
    set({ accounts: next });
    scheduleArrayPersist('accounts', next);
  },

  deleteAccount: (id) => {
    const next = get().accounts.filter((a) => a.id !== id);
    set({ accounts: next });
    scheduleArrayPersist('accounts', next);
    void addTombstone('accounts', id);
  },
});
