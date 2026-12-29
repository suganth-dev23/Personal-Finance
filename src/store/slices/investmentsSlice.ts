import type { StateCreator } from 'zustand';
import { Investment } from '../../types/finance';
import { generateId } from '../../utils/id';
import { todayLocal } from '../../utils/date';
import { addTombstone } from '../../utils/db';
import { scheduleArrayPersist } from '../persistence';
import type { FinanceStore, InvestmentsSlice } from '../types';

export const createInvestmentsSlice: StateCreator<FinanceStore, [], [], InvestmentsSlice> = (set, get) => ({
  investments: [],

  addInvestment: (invData) => {
    const now = new Date().toISOString();
    const today = todayLocal();
    const newInv: Investment = {
      ...invData,
      id: generateId('inv'),
      startDate: invData.startDate || today,
      createdAt: invData.createdAt || now,
      lastUpdated: today,
      updatedAt: now,
      logs: invData.logs && invData.logs.length > 0
        ? invData.logs
        : [
            {
              id: generateId('log'),
              date: today,
              investedDelta: invData.investedAmount,
              valueDelta: invData.currentValue,
              note: 'Initial holding created',
            },
          ],
    };
    const next = [newInv, ...get().investments];
    set({ investments: next });
    if (get().isInitialized) scheduleArrayPersist('investments', next);
    return newInv;
  },

  updateInvestment: (id, updated) => {
    const now = new Date().toISOString();
    const today = todayLocal();
    const next = get().investments.map((i) => {
      if (i.id !== id) return i;
      const invDelta = updated.investedAmount !== undefined ? updated.investedAmount - i.investedAmount : 0;
      const valDelta = updated.currentValue !== undefined ? updated.currentValue - i.currentValue : 0;
      let newLogs = i.logs || [];
      if (Math.abs(invDelta) > 0.01 || Math.abs(valDelta) > 0.01) {
        newLogs = [
          ...newLogs,
          {
            id: generateId('log'),
            date: today,
            investedDelta: invDelta,
            valueDelta: valDelta,
            note: updated.notes || 'Valuation updated',
          },
        ];
      }
      return {
        ...i,
        ...updated,
        createdAt: i.createdAt || i.logs?.[0]?.date || i.lastUpdated,
        startDate: i.startDate || updated.startDate,
        lastUpdated: today,
        updatedAt: now,
        logs: newLogs,
      };
    });
    set({ investments: next });
    if (get().isInitialized) scheduleArrayPersist('investments', next);
  },

  deleteInvestment: (id) => {
    void addTombstone('investments', id);
    const next = get().investments.filter((i) => i.id !== id);
    set({ investments: next });
    if (get().isInitialized) scheduleArrayPersist('investments', next);
  },
});
