import type { StateCreator } from 'zustand';
import { Budget } from '../../types/finance';
import { generateId } from '../../utils/id';
import { addTombstone } from '../../utils/db';
import { scheduleArrayPersist } from '../persistence';
import type { BudgetsSlice, FinanceStore } from '../types';

export const createBudgetsSlice: StateCreator<FinanceStore, [], [], BudgetsSlice> = (set, get) => ({
  budgets: [],

  setBudgetForCategory: (category, monthlyLimit) => {
    const now = new Date().toISOString();
    const prev = get().budgets;
    const existingIdx = prev.findIndex((b) => b.category.toLowerCase() === category.toLowerCase());
    let next: Budget[];
    if (existingIdx >= 0) {
      next = [...prev];
      next[existingIdx] = { ...next[existingIdx], monthlyLimit, updatedAt: now };
    } else {
      next = [...prev, { id: generateId('b'), category, monthlyLimit, updatedAt: now }];
    }
    set({ budgets: next });
    if (get().isInitialized) scheduleArrayPersist('budgets', next);
  },

  deleteBudget: (id) => {
    void addTombstone('budgets', id);
    const next = get().budgets.filter((b) => b.id !== id);
    set({ budgets: next });
    if (get().isInitialized) scheduleArrayPersist('budgets', next);
  },
});
