import type { StateCreator } from 'zustand';
import { DreamGoal } from '../../types/finance';
import { generateId } from '../../utils/id';
import { todayLocal } from '../../utils/date';
import { addTombstone } from '../../utils/db';
import { emitFinanceEvent, scheduleArrayPersist, scheduleSinglePersist } from '../persistence';
import { EMPTY_EMERGENCY_FUND, FinanceStore, GoalsSlice } from '../types';

export const createGoalsSlice: StateCreator<FinanceStore, [], [], GoalsSlice> = (set, get) => ({
  emergencyFund: EMPTY_EMERGENCY_FUND,
  dreams: [],

  updateEmergencySettings: (targetMonths, manualTargetAmount) => {
    const now = new Date().toISOString();
    const next = {
      ...get().emergencyFund,
      targetMonths,
      manualTargetAmount,
      updatedAt: now,
    };
    set({ emergencyFund: next });
    if (get().isInitialized) scheduleSinglePersist('emergencyFund', next);
  },

  addEmergencyContribution: (amount, type, note, date) => {
    const now = new Date().toISOString();
    const today = date || todayLocal();
    const prev = get().emergencyFund;
    const newContribution = {
      id: generateId('em'),
      date: today,
      amount,
      type,
      note: note || (type === 'deposit' ? 'Emergency Fund Deposit' : 'Emergency Fund Withdrawal'),
      createdAt: now,
      updatedAt: now,
    };

    const newSaved =
      type === 'deposit' ? prev.currentSaved + amount : Math.max(0, prev.currentSaved - amount);

    const next = {
      ...prev,
      currentSaved: newSaved,
      contributions: [newContribution, ...prev.contributions],
      updatedAt: now,
    };

    set({ emergencyFund: next });
    if (get().isInitialized) scheduleSinglePersist('emergencyFund', next);

    const target =
      prev.manualTargetAmount || prev.targetMonths * (prev.monthlyExpenseBaseline || 50000);
    emitFinanceEvent({
      type: 'emergency_contributed',
      amount,
      fundType: type,
      isFullyFunded: newSaved >= target,
    });
  },

  addDream: (dreamData) => {
    const now = new Date().toISOString();
    const initialSaved = dreamData.initialSaved || 0;
    const today = todayLocal();
    const newDream: DreamGoal = {
      id: generateId('dream'),
      name: dreamData.name,
      targetAmount: dreamData.targetAmount,
      currentSaved: initialSaved,
      targetDate: dreamData.targetDate,
      category: dreamData.category || 'General',
      icon: dreamData.icon || 'Target',
      color: dreamData.color || '#3b82f6',
      priority: dreamData.priority || 'medium',
      createdAt: today,
      updatedAt: now,
      contributions:
        initialSaved > 0
          ? [
              {
                id: generateId('dc'),
                date: today,
                amount: initialSaved,
                note: 'Initial contribution',
                createdAt: now,
              },
            ]
          : [],
    };
    const next = [newDream, ...get().dreams];
    set({ dreams: next });
    if (get().isInitialized) scheduleArrayPersist('dreams', next);
    return newDream;
  },

  updateDream: (id, updated) => {
    const now = new Date().toISOString();
    const next = get().dreams.map((d) => (d.id === id ? { ...d, ...updated, updatedAt: now } : d));
    set({ dreams: next });
    if (get().isInitialized) scheduleArrayPersist('dreams', next);
  },

  deleteDream: (id) => {
    void addTombstone('dreams', id);
    const next = get().dreams.filter((d) => d.id !== id);
    set({ dreams: next });
    if (get().isInitialized) scheduleArrayPersist('dreams', next);
  },

  addDreamContribution: (dreamId, amount, note, date) => {
    const now = new Date().toISOString();
    const today = date || todayLocal();
    const newContribution = {
      id: generateId('dc'),
      date: today,
      amount,
      note: note || 'Goal Contribution',
      createdAt: now,
      updatedAt: now,
    };

    const next = get().dreams.map((d) =>
      d.id === dreamId
        ? {
            ...d,
            currentSaved: d.currentSaved + amount,
            contributions: [newContribution, ...(d.contributions || [])],
            updatedAt: now,
          }
        : d
    );
    set({ dreams: next });
    if (get().isInitialized) scheduleArrayPersist('dreams', next);

    const targetDream = next.find((d) => d.id === dreamId);
    if (targetDream) {
      const isCompleted = targetDream.currentSaved >= targetDream.targetAmount;
      emitFinanceEvent({
        type: 'dream_contributed',
        dreamId,
        dreamName: targetDream.name,
        amount,
        isCompleted,
      });
      if (isCompleted) {
        emitFinanceEvent({ type: 'dream_completed', dream: targetDream });
      }
    }
  },
});
