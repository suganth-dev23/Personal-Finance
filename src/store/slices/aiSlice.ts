import type { StateCreator } from 'zustand';
import { AIHealthReport, AISettings } from '../../types/finance';
import { DEFAULT_AI_MODELS } from '../../services/aiService';
import { generateId } from '../../utils/id';
import { addTombstone } from '../../utils/db';
import { scheduleArrayPersist, scheduleSinglePersist } from '../persistence';
import { computeFinancialAggregates } from '../selectors';
import type { AiSlice, FinanceStore } from '../types';

export const createAiSlice: StateCreator<FinanceStore, [], [], AiSlice> = (set, get) => ({
  aiSettings: {
    provider: 'gemini',
    apiKey: '',
    model: DEFAULT_AI_MODELS.gemini,
  },
  aiReports: [],

  updateAISettings: (settings) => {
    const prev = get().aiSettings;
    const provider = settings.provider || prev.provider;
    const resolvedModel = settings.model?.trim() || prev.model?.trim() || DEFAULT_AI_MODELS[provider];
    const next: AISettings = {
      ...prev,
      ...settings,
      provider,
      model: resolvedModel,
      updatedAt: new Date().toISOString(),
    };
    set({ aiSettings: next });
    if (get().isInitialized) scheduleSinglePersist('aiSettings', next);
  },

  saveAIReport: (reportData) => {
    const now = new Date().toISOString();
    const newReport: AIHealthReport = {
      ...reportData,
      id: generateId('rep'),
      createdAt: now,
      updatedAt: now,
    };
    const next = [newReport, ...get().aiReports];
    set({ aiReports: next });
    if (get().isInitialized) scheduleArrayPersist('aiReports', next);
  },

  deleteAIReport: (id) => {
    void addTombstone('aiReports', id);
    const next = get().aiReports.filter((r) => r.id !== id);
    set({ aiReports: next });
    if (get().isInitialized) scheduleArrayPersist('aiReports', next);
  },

  getAggregatesForAI: () => {
    const state = get();
    return computeFinancialAggregates({
      transactions: state.transactions,
      byMonth: state.byMonth,
      budgets: state.budgets,
      categories: state.categories,
      emergencyFund: state.emergencyFund,
      investments: state.investments,
      dreams: state.dreams,
    });
  },
});
