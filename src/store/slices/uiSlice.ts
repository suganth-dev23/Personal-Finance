import type { StateCreator } from 'zustand';
import { AppView, FinanceStore, UiSlice, VALID_APP_VIEWS } from '../types';
import { emitFinanceEvent, retryAllDirty, subscribeFinanceEvent } from '../persistence';

function getInitialView(): AppView {
  if (typeof window !== 'undefined' && window.location.hash) {
    const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase() as AppView;
    if ((VALID_APP_VIEWS as readonly string[]).includes(raw)) return raw;
  }
  return 'dashboard';
}

export const createUiSlice: StateCreator<FinanceStore, [], [], UiSlice> = (set) => ({
  currentView: getInitialView(),
  setCurrentView: (view) => {
    set({ currentView: view });
    if (typeof window !== 'undefined') {
      const targetHash = `#/${view}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, '', targetHash);
      }
    }
  },

  isInitialized: false,
  unreadableRecordCount: 0,
  isUnreadableBannerDismissed: false,
  dismissUnreadableBanner: () => set({ isUnreadableBannerDismissed: true }),

  saveError: null,
  retrySave: () => {
    void retryAllDirty();
  },
  clearSaveError: () => set({ saveError: null }),

  crossTabStale: false,
  dismissCrossTabStale: () => set({ crossTabStale: false }),

  subscribeFinanceEvent,
  emitFinanceEvent,
});
