import type { StateCreator } from 'zustand';
import { Category } from '../../types/finance';
import { DEFAULT_CATEGORIES } from '../../constants/defaultCategories';
import { generateId } from '../../utils/id';
import { addTombstone } from '../../utils/db';
import { getCustomAutoRules, saveCustomAutoRules } from '../../utils/categoryMatcher';
import { scheduleArrayPersist } from '../persistence';
import { buildTransactionsByMonthIndex } from '../selectors';
import type { CategoriesSlice, FinanceStore } from '../types';

export const createCategoriesSlice: StateCreator<FinanceStore, [], [], CategoriesSlice> = (set, get) => ({
  categories: DEFAULT_CATEGORIES,

  addCategory: (catData) => {
    const trimmedName = catData.name.trim();
    const existing = get().categories.find(
      (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (existing) {
      console.warn(`[FinanceStore] Category "${trimmedName}" already exists.`);
      return existing;
    }
    const now = new Date().toISOString();
    const newCat: Category = {
      ...catData,
      name: trimmedName,
      id: generateId('cat'),
      isCustom: true,
      updatedAt: now,
    };
    const next = [...get().categories, newCat];
    set({ categories: next });
    if (get().isInitialized) scheduleArrayPersist('categories', next);
    return newCat;
  },

  updateCategory: (id, updated) => {
    const state = get();
    const existing = state.categories.find((c) => c.id === id);
    if (!existing) return;

    if (updated.name) {
      const trimmedName = updated.name.trim();
      const duplicate = state.categories.find(
        (c) => c.id !== id && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        console.warn(`[FinanceStore] Cannot rename: category "${trimmedName}" already exists.`);
        return;
      }
    }

    const now = new Date().toISOString();
    const cleanUpdated = {
      ...updated,
      ...(updated.name ? { name: updated.name.trim() } : {}),
      updatedAt: now,
    };
    const oldName = existing.name;
    const newName = cleanUpdated.name;

    const nextCategories = state.categories.map((c) =>
      c.id === id ? { ...c, ...cleanUpdated } : c
    );

    if (newName && newName.toLowerCase() !== oldName.toLowerCase()) {
      const oldLower = oldName.toLowerCase();
      const nextTxs = state.transactions.map((t) =>
        (t.category || '').toLowerCase() === oldLower ? { ...t, category: newName, updatedAt: now } : t
      );
      const nextBudgets = state.budgets.map((b) =>
        (b.category || '').toLowerCase() === oldLower ? { ...b, category: newName, updatedAt: now } : b
      );
      const nextRec = state.recurringPayments.map((rp) =>
        (rp.category || '').toLowerCase() === oldLower ? { ...rp, category: newName, updatedAt: now } : rp
      );

      set({
        categories: nextCategories,
        transactions: nextTxs,
        byMonth: buildTransactionsByMonthIndex(nextTxs),
        budgets: nextBudgets,
        recurringPayments: nextRec,
      });

      if (state.isInitialized) {
        scheduleArrayPersist('categories', nextCategories);
        scheduleArrayPersist('transactions', nextTxs);
        scheduleArrayPersist('budgets', nextBudgets);
        scheduleArrayPersist('recurringPayments', nextRec);
      }

      try {
        const rules = getCustomAutoRules();
        let changed = false;
        const updatedRules = rules.map((r) => {
          if ((r.category || '').toLowerCase() === oldLower) {
            changed = true;
            return { ...r, category: newName };
          }
          return r;
        });
        if (changed) saveCustomAutoRules(updatedRules);
      } catch (err) {
        console.error('Failed to update categoryMatcher rules on category rename:', err);
      }
    } else {
      set({ categories: nextCategories });
      if (state.isInitialized) scheduleArrayPersist('categories', nextCategories);
    }
  },

  deleteCategory: (id, reassignTo = 'Others') => {
    const state = get();
    const targetCat = state.categories.find((c) => c.id === id);
    if (!targetCat) return;
    if (!targetCat.isCustom) {
      console.warn(`[FinanceStore] Default category "${targetCat.name}" cannot be deleted.`);
      return;
    }

    const now = new Date().toISOString();
    const oldLower = targetCat.name.toLowerCase();

    void addTombstone('categories', id);
    const nextCategories = state.categories.filter((c) => c.id !== id);
    const nextTxs = state.transactions.map((t) =>
      (t.category || '').toLowerCase() === oldLower ? { ...t, category: reassignTo, updatedAt: now } : t
    );

    const targetBudget = state.budgets.find((b) => (b.category || '').toLowerCase() === oldLower);
    let nextBudgets = state.budgets;
    if (targetBudget) {
      void addTombstone('budgets', targetBudget.id);
      nextBudgets = state.budgets.filter((b) => b.id !== targetBudget.id);
    }

    const nextRec = state.recurringPayments.map((rp) =>
      (rp.category || '').toLowerCase() === oldLower ? { ...rp, category: reassignTo, updatedAt: now } : rp
    );

    set({
      categories: nextCategories,
      transactions: nextTxs,
      byMonth: buildTransactionsByMonthIndex(nextTxs),
      budgets: nextBudgets,
      recurringPayments: nextRec,
    });

    if (state.isInitialized) {
      scheduleArrayPersist('categories', nextCategories);
      scheduleArrayPersist('transactions', nextTxs);
      if (targetBudget) scheduleArrayPersist('budgets', nextBudgets);
      scheduleArrayPersist('recurringPayments', nextRec);
    }
  },
});
