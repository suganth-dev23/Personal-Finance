import React, { useMemo, useState } from 'react';
import {
  Plus,
  Sparkles,
  Sun,
  Moon,
  RefreshCw,
  Eye,
  EyeOff,
  Search,
  Calendar,
} from 'lucide-react';
import { AnimatePresence, m } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { usePeriodMetrics } from '../../store/hooks';
import { AnimatedCurrency } from '../ui/AnimatedCurrency';
import { SegmentedPill, type SegmentedPillOption } from '../ui/SegmentedPill';
import { getCurrentMonthYear, getFinancialYearRange, type PeriodMode } from '../../utils/date';
import { StreakBanner } from '../common/StreakBanner';
import { VIEW_TITLES } from '../../constants/viewTitles';
import { SPRING_MICRO, SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface NavbarProps {
  onOpenAddTx: () => void;
  onOpenCommandPalette?: () => void;
}

const SHORT_PERIOD_LABELS: Record<PeriodMode, string> = {
  monthly: 'Monthly',
  quarterly: 'Qtr',
  fy: 'FY',
};

export const Navbar: React.FC<NavbarProps> = ({
  onOpenAddTx,
  onOpenCommandPalette,
}) => {
  const {
    currentView,
    setCurrentView,
    darkMode,
    setDarkMode,
    privacyMode,
    setPrivacyMode,
    periodMode,
    setPeriodMode,
    syncStatus,
    isDriveConnected,
    triggerSync,
  } = useFinanceStore(
    useShallow((s) => ({
      currentView: s.currentView,
      setCurrentView: s.setCurrentView,
      darkMode: s.darkMode,
      setDarkMode: s.setDarkMode,
      privacyMode: s.privacyMode,
      setPrivacyMode: s.setPrivacyMode,
      periodMode: s.periodMode,
      setPeriodMode: s.setPeriodMode,
      syncStatus: s.syncStatus,
      isDriveConnected: s.isDriveConnected,
      triggerSync: s.triggerSync,
    }))
  );
  const { income: periodIncome, expense: periodExpense, label: periodLabel } = usePeriodMetrics();
  const { monthName, year } = getCurrentMonthYear();
  const currentFy = getFinancialYearRange();
  const meta = VIEW_TITLES[currentView] || { title: 'DhanVeda', subtitle: '' };
  const reduced = useReducedMotion();

  const [mobilePeriodOpen, setMobilePeriodOpen] = useState(false);

  const periodOptions = useMemo<SegmentedPillOption<PeriodMode>[]>(
    () => [
      { value: 'monthly', label: 'Monthly', title: `${monthName} ${year} (Monthly)` },
      { value: 'quarterly', label: 'Qtr', title: `Quarterly (${currentFy.label})` },
      { value: 'fy', label: currentFy.label, title: `${currentFy.label} (Apr–Mar)` },
    ],
    [monthName, year, currentFy.label]
  );

  const togglePrivacy = () => {
    setPrivacyMode((prev) => !prev);
  };

  return (
    <header
      role="banner"
      aria-label="Main Header"
      className="sticky top-0 z-20 surface-glass border-b border-line px-4 sm:px-8 py-3.5 flex items-center justify-between gap-3 transition-colors"
    >
      {/* Zone 1: Title & Reporting Period */}
      <div className="min-w-0 flex items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-ink-1 tracking-tight leading-none truncate">
              {meta.title}
            </h1>
            <div className="hidden sm:block">
              <SegmentedPill
                options={periodOptions}
                value={periodMode}
                onChange={setPeriodMode}
                layoutId="navbar-period-mode"
                size="sm"
                ariaLabel="Reporting period"
              />
            </div>
          </div>
          <p className="hidden md:block text-xs font-medium text-ink-3 mt-1 truncate">
            {meta.subtitle}
          </p>
        </div>

        {/* Mobile Period Popover Pill */}
        <div className="relative sm:hidden">
          <button
            type="button"
            onClick={() => setMobilePeriodOpen((o) => !o)}
            aria-label="Select reporting period"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sunken border border-line text-[11px] font-bold text-ink-2"
          >
            <Calendar className="w-3 h-3 text-primary" />
            <span>{SHORT_PERIOD_LABELS[periodMode]}</span>
          </button>
          <AnimatePresence>
            {mobilePeriodOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMobilePeriodOpen(false)}
                />
                <m.div
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
                  transition={reduced ? { duration: 0 } : SPRING_FLUID}
                  className="absolute left-0 mt-1.5 z-40 w-40 rounded-xl surface-glass border border-line p-1 space-y-0.5"
                >
                  {(['monthly', 'quarterly', 'fy'] as PeriodMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setPeriodMode(mode);
                        setMobilePeriodOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-semibold ${
                        periodMode === mode
                          ? 'bg-primary-tint text-primary'
                          : 'text-ink-2 hover:bg-sunken'
                      }`}
                    >
                      {mode === 'monthly'
                        ? `${monthName} ${year}`
                        : mode === 'quarterly'
                        ? 'Quarterly'
                        : `${currentFy.label} (Apr–Mar)`}
                    </button>
                  ))}
                </m.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Zone 2 & 3: Search Pill & Workspace Controls */}
      <div className="flex items-center gap-2 shrink-0">
        {onOpenCommandPalette && (
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.98 }}
            transition={SPRING_MICRO}
            onClick={onOpenCommandPalette}
            aria-label="Open Command Palette (Cmd+K)"
            title="Search transactions, jump to views, or quick log (⌘K)"
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-sunken/90 hover:bg-sunken border border-line text-xs text-ink-3 hover:text-ink-1 transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="hidden md:inline font-medium">
              Search or type &apos;640 swiggy&apos;...
            </span>
            <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded bg-surface border border-line text-[10px] font-bold text-ink-3 font-numeric ml-1">
              ⌘K
            </kbd>
          </m.button>
        )}

        {/* Google Drive Sync Status Button */}
        {isDriveConnected ? (
          <button
            type="button"
            onClick={() => triggerSync(true)}
            title={
              syncStatus === 'syncing'
                ? 'Syncing with Google Drive...'
                : 'Google Drive Synced. Click to sync now.'
            }
            aria-label={
              syncStatus === 'syncing'
                ? 'Syncing with Google Drive'
                : 'Google Drive sync status'
            }
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sunken hover:bg-line text-xs font-medium transition-colors press cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                syncStatus === 'syncing'
                  ? 'text-primary animate-spin'
                  : syncStatus === 'error'
                  ? 'text-negative'
                  : 'text-positive'
              }`}
            />
            <span className="hidden xl:inline text-ink-2">
              {syncStatus === 'syncing' ? 'Syncing...' : 'Synced'}
            </span>
          </button>
        ) : null}

        {/* Active Period Flow Summary */}
        <div
          title={periodLabel}
          className="hidden 2xl:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-sunken border border-line text-xs font-numeric tabular-nums"
        >
          <span className="text-ink-3">
            In:{' '}
            <AnimatedCurrency
              value={periodIncome}
              compact
              className="font-bold text-positive"
            />
          </span>
          <span className="text-ink-3" aria-hidden="true">
            ·
          </span>
          <span className="text-ink-3">
            Out:{' '}
            <AnimatedCurrency
              value={periodExpense}
              compact
              className="font-bold text-ink-1"
            />
          </span>
        </div>

        {/* Daily Streak Indicator */}
        <StreakBanner compact={true} />

        {/* Privacy Mode Toggle with spring icon pop */}
        <m.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.88 }}
          transition={SPRING_MICRO}
          onClick={togglePrivacy}
          className="w-10 h-10 flex items-center justify-center rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
          title={
            privacyMode
              ? 'Disable privacy mode'
              : 'Enable privacy mode (blur amounts)'
          }
          aria-label={
            privacyMode
              ? 'Disable privacy mode'
              : 'Enable privacy mode (blur amounts)'
          }
        >
          <AnimatePresence mode="wait" initial={false}>
            <m.span
              key={privacyMode ? 'hidden' : 'visible'}
              initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.7 }}
              transition={reduced ? { duration: 0 } : SPRING_MICRO}
              className="inline-flex"
            >
              {privacyMode ? (
                <EyeOff className="w-4 h-4 text-reward" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </m.span>
          </AnimatePresence>
        </m.button>

        {/* AI Quick Button */}
        {currentView !== 'ai' && (
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.96 }}
            transition={SPRING_MICRO}
            onClick={() => setCurrentView('ai')}
            aria-label="AI Health Summary"
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-reward bg-reward-tint hover:bg-reward-fill/20 border border-reward/30 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-reward" />
            <span>AI Health</span>
          </m.button>
        )}

        {/* Add Transaction Button (Tablet only) */}
        <m.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={SPRING_MICRO}
          onClick={onOpenAddTx}
          aria-label="Add Transaction"
          className="hidden sm:flex lg:hidden items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:opacity-95 text-on-primary font-bold text-xs sm:text-sm shadow-xs transition-opacity cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add</span>
        </m.button>

        {/* Mobile Theme Toggle with 90° spring rotation */}
        <m.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.88 }}
          transition={SPRING_MICRO}
          onClick={() => setDarkMode((prev) => !prev)}
          className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl text-ink-3 hover:bg-sunken transition-colors cursor-pointer"
          title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <AnimatePresence mode="wait" initial={false}>
            <m.span
              key={darkMode ? 'sun' : 'moon'}
              initial={reduced ? { opacity: 1 } : { opacity: 0, rotate: -90, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.7 }}
              transition={reduced ? { duration: 0 } : SPRING_MICRO}
              className="inline-flex"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-reward" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </m.span>
          </AnimatePresence>
        </m.button>
      </div>
    </header>
  );
};
