import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore, initFinanceStore } from './store/useFinanceStore';
import { useLitePerf } from './hooks/useLitePerf';
import { useReducedMotion } from './hooks/useReducedMotion';
import { GamificationProvider } from './context/GamificationContext';
import { ToastProvider } from './components/common/ToastProvider';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { VIEW_TITLES } from './constants/viewTitles';
import { MobileNav } from './components/layout/MobileNav';
import { ViewSkeleton } from './components/common/ViewSkeleton';
import { ViewTransition } from './components/common/ViewTransition';
import { AppErrorBoundary } from './components/common/AppErrorBoundary';
import { PinLockVeil } from './components/common/PinLockVeil';
import { PREF_KEYS, getPrefRaw } from './utils/preferencesStorage';
import { exportRawIndexedDBData } from './utils/recordValidation';
import { AlertTriangle, Download, RefreshCw, X } from 'lucide-react';
import type { Badge, Transaction } from './types/finance';

import { DashboardView } from './components/dashboard/DashboardView';
const MobileMoreDrawer = lazy(() =>
  import('./components/layout/MobileMoreDrawer').then(m => ({ default: m.MobileMoreDrawer }))
);
const TransactionModal = lazy(() =>
  import('./components/transactions/TransactionModal').then(m => ({ default: m.TransactionModal }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/common/CommandPaletteModal').then(m => ({ default: m.CommandPaletteModal }))
);
const BadgePopup = lazy(() =>
  import('./components/gamification/BadgePopup').then(m => ({ default: m.BadgePopup }))
);
const TransactionListView = lazy(() =>
  import('./components/transactions/TransactionListView').then(m => ({ default: m.TransactionListView }))
);
const AccountsView = lazy(() =>
  import('./components/accounts/AccountsView').then(m => ({ default: m.AccountsView }))
);
const PeopleView = lazy(() =>
  import('./components/people/PeopleView').then(m => ({ default: m.PeopleView }))
);
const BudgetsView = lazy(() =>
  import('./components/budgets/BudgetsView').then(m => ({ default: m.BudgetsView }))
);
const RecurringPaymentsView = lazy(() =>
  import('./components/recurring/RecurringPaymentsView').then(m => ({ default: m.RecurringPaymentsView }))
);
const CategoriesView = lazy(() =>
  import('./components/categories/CategoriesView').then(m => ({ default: m.CategoriesView }))
);
const EmergencyFundView = lazy(() =>
  import('./components/emergency/EmergencyFundView').then(m => ({ default: m.EmergencyFundView }))
);
const InvestmentsView = lazy(() =>
  import('./components/investments/InvestmentsView').then(m => ({ default: m.InvestmentsView }))
);
const TaxSummaryView = lazy(() =>
  import('./components/tax/TaxSummaryView').then(m => ({ default: m.TaxSummaryView }))
);
const DreamsView = lazy(() =>
  import('./components/dreams/DreamsView').then(m => ({ default: m.DreamsView }))
);
const AIHealthSummaryView = lazy(() =>
  import('./components/ai/AIHealthSummaryView').then(m => ({ default: m.AIHealthSummaryView }))
);
const StatementImportView = lazy(() =>
  import('./components/import/StatementImportView').then(m => ({ default: m.StatementImportView }))
);
const SettingsView = lazy(() =>
  import('./components/settings/SettingsView').then(m => ({ default: m.SettingsView }))
);
const BadgeShowcase = lazy(() =>
  import('./components/gamification/BadgeShowcase').then(m => ({ default: m.BadgeShowcase }))
);

const LazyBadgePopupHost: React.FC = () => {
  const subscribeFinanceEvent = useFinanceStore((s) => s.subscribeFinanceEvent);
  const [initialBadges, setInitialBadges] = useState<Badge[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    return subscribeFinanceEvent((event) => {
      if (event.type === 'badge_earned' && event.badge) {
        setInitialBadges((prev) => [...prev, event.badge as Badge]);
        setMounted(true);
      }
    });
  }, [subscribeFinanceEvent]);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <BadgePopup initialQueue={initialBadges} />
    </Suspense>
  );
};

const MainContent: React.FC = () => {
  const {
    currentView,
    unreadableRecordCount,
    isUnreadableBannerDismissed,
    dismissUnreadableBanner,
    saveError,
    retrySave,
    clearSaveError,
    crossTabStale,
    dismissCrossTabStale,
    reloadFromDB,
  } = useFinanceStore(
    useShallow((s) => ({
      currentView: s.currentView,
      unreadableRecordCount: s.unreadableRecordCount,
      isUnreadableBannerDismissed: s.isUnreadableBannerDismissed,
      dismissUnreadableBanner: s.dismissUnreadableBanner,
      saveError: s.saveError,
      retrySave: s.retrySave,
      clearSaveError: s.clearSaveError,
      crossTabStale: s.crossTabStale,
      dismissCrossTabStale: s.dismissCrossTabStale,
      reloadFromDB: s.reloadFromDB,
    }))
  );
  const [isAddTxOpen, setIsAddTxOpen] = useState(false);
  const [txModalMounted, setTxModalMounted] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [isMoreDrawerOpen, setIsMoreDrawerOpen] = useState(false);
  const [moreDrawerMounted, setMoreDrawerMounted] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [paletteMounted, setPaletteMounted] = useState(false);

  useEffect(() => {
    const title = VIEW_TITLES[currentView]?.title || 'DhanVeda';
    document.title = `${title} — INR Personal Finance & Wealth Tracker`;
  }, [currentView]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteMounted(true);
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleOpenAddTx = () => {
    setEditingTx(null);
    setTxModalMounted(true);
    setIsAddTxOpen(true);
  };

  const handleEditTx = (tx: Transaction) => {
    setEditingTx(tx);
    setTxModalMounted(true);
    setIsAddTxOpen(true);
  };

  const handleCloseAddTx = useCallback(() => {
    setIsAddTxOpen(false);
  }, []);

  return (
    <div className="flex min-h-screen bg-app dark:bg-app text-ink-1 transition-colors">
      {/* Desktop Sidebar */}
      <Sidebar onOpenAddTx={handleOpenAddTx} />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full pb-[calc(5rem+env(safe-area-inset-bottom,0px))] lg:pb-8 overflow-x-clip">
        {/* Top Navbar */}
        <Navbar
          onOpenAddTx={handleOpenAddTx}
          onOpenCommandPalette={() => {
            setPaletteMounted(true);
            setIsCommandPaletteOpen(true);
          }}
        />

        {/* Dynamic Lazy-Loaded View Router */}
        <main className="flex-1 px-4 sm:px-8 py-6 w-full max-w-full overflow-x-clip">
          {unreadableRecordCount > 0 && !isUnreadableBannerDismissed && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-ink-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-slide-up"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink-1">
                    {unreadableRecordCount} {unreadableRecordCount === 1 ? 'record' : 'records'} could not be read
                  </p>
                  <p className="text-xs text-ink-3">
                    Malformed records are safely kept in storage and omitted from views. You can export raw data anytime.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => exportRawIndexedDBData()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export raw data
                </button>
                <button
                  type="button"
                  onClick={dismissUnreadableBanner}
                  className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
                  aria-label="Dismiss unreadable records warning"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {crossTabStale && (
            <div
              role="status"
              className="mb-6 p-4 rounded-2xl bg-primary-tint border border-primary/30 text-ink-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-slide-up"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-primary text-on-primary shrink-0">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink-1">
                    Data changed in another tab
                  </p>
                  <p className="text-xs text-ink-3">
                    A transaction or record was modified in another window. Refresh to load latest data.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={async () => {
                    dismissCrossTabStale();
                    try {
                      await reloadFromDB();
                    } catch {
                      window.location.reload();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:opacity-95 text-on-primary text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={dismissCrossTabStale}
                  className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
                  aria-label="Dismiss cross-tab notice"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-ink-1 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-slide-up"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink-1">
                    Some changes could not be saved (storage full or blocked)
                  </p>
                  <p className="text-xs text-ink-3">
                    Your data is still in memory; don't close this tab until storage is free.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={retrySave}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={clearSaveError}
                  className="p-1.5 rounded-lg text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
                  aria-label="Dismiss save error warning"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <ViewTransition viewKey={currentView}>
            <AppErrorBoundary
              key={currentView}
              fallbackTitle={`${VIEW_TITLES[currentView]?.title || 'View'} encountered an error`}
            >
              <Suspense fallback={<ViewSkeleton view={currentView} />}>
                {currentView === 'dashboard' && (
                  <DashboardView
                    onOpenAddTx={handleOpenAddTx}
                    onEditTransaction={handleEditTx}
                  />
                )}
                {currentView === 'accounts' && <AccountsView />}
                {currentView === 'transactions' && (
                  <TransactionListView
                    onOpenAddModal={handleOpenAddTx}
                    onEditTransaction={handleEditTx}
                  />
                )}
                {currentView === 'people' && <PeopleView />}
                {currentView === 'budgets' && <BudgetsView />}
                {currentView === 'recurring' && <RecurringPaymentsView />}
                {currentView === 'categories' && <CategoriesView />}
                {currentView === 'emergency' && <EmergencyFundView />}
                {currentView === 'investments' && <InvestmentsView />}
                {currentView === 'tax' && <TaxSummaryView />}
                {currentView === 'dreams' && <DreamsView />}
                {currentView === 'ai' && <AIHealthSummaryView />}
                {currentView === 'import' && <StatementImportView />}
                {currentView === 'settings' && <SettingsView />}
                {currentView === 'badges' && <BadgeShowcase />}
              </Suspense>
            </AppErrorBoundary>
          </ViewTransition>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileNav
        onOpenMore={() => {
          setMoreDrawerMounted(true);
          setIsMoreDrawerOpen(true);
        }}
        onOpenAddTx={handleOpenAddTx}
      />

      {/* Mobile More Drawer (Lazy-loaded on first open) */}
      {moreDrawerMounted && (
        <Suspense fallback={null}>
          <MobileMoreDrawer
            isOpen={isMoreDrawerOpen}
            onClose={() => setIsMoreDrawerOpen(false)}
          />
        </Suspense>
      )}

      {/* Global Add/Edit Transaction Modal (Lazy-loaded on first open) */}
      {txModalMounted && (
        <Suspense fallback={null}>
          <TransactionModal
            isOpen={isAddTxOpen}
            onClose={handleCloseAddTx}
            initialTransaction={editingTx}
          />
        </Suspense>
      )}

      {/* Global Cmd+K Command Palette (Lazy-loaded on first open) */}
      {paletteMounted && (
        <Suspense fallback={null}>
          <CommandPaletteModal
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            onOpenAddTx={handleOpenAddTx}
            onEditTransaction={handleEditTx}
          />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  const calmMode = useFinanceStore((s) => s.calmMode);
  const autoHideOnBlur = useFinanceStore((s) => s.autoHideOnBlur);
  const setPrivacyMode = useFinanceStore((s) => s.setPrivacyMode);
  const isLitePerf = useLitePerf();
  const prefersReduced = useReducedMotion();
  const disableMotion = prefersReduced || isLitePerf || calmMode;
  const [isPinLocked, setIsPinLocked] = useState<boolean>(() =>
    Boolean(getPrefRaw(PREF_KEYS.PIN_LOCK_HASH) && getPrefRaw(PREF_KEYS.PIN_LOCK_SALT))
  );

  useEffect(() => {
    return initFinanceStore();
  }, []);

  useEffect(() => {
    if (!autoHideOnBlur) return;
    const hideBalances = () => {
      setPrivacyMode(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hideBalances();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', hideBalances);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', hideBalances);
    };
  }, [autoHideOnBlur, setPrivacyMode]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={disableMotion ? 'always' : 'user'}>
        <GamificationProvider>
          <ToastProvider>
            {isPinLocked && <PinLockVeil onUnlock={() => setIsPinLocked(false)} />}
            <MainContent />
            <LazyBadgePopupHost />
          </ToastProvider>
        </GamificationProvider>
      </MotionConfig>
    </LazyMotion>
  );
}

