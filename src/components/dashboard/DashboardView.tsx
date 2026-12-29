import React, { useState, useCallback, useMemo, Suspense, lazy } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  Wallet,
  Plus,
  UploadCloud,
  Sparkles,
  Users,
  CalendarClock,
  ChevronDown,
  PieChart,
  Activity,
  TrendingUp,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  useTotalBalance,
  useTotalNetWorth,
  usePeerBalances,
  useInvestmentMetrics,
  useEmergencyFundRunwayMonths,
  usePeriodMetrics,
  usePeriodCategorySpending,
  useCreditCardAlerts,
} from '../../store/hooks';
import { CreditCardAlertStrip } from '../accounts/CreditCardUtilizationBadge';
import { Transaction } from '../../types/finance';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { BudgetHealthWidget } from './BudgetHealthWidget';
import { RecentTransactions } from './RecentTransactions';
import { AIInsightsWidget } from './AIInsightsWidget';
import { CashFlowRunwayCard, RecurringBillsCard } from './RecurringAndRunwayWidget';
import { OwedSummaryWidget } from './OwedSummaryWidget';
import { SetupChecklistCard } from './SetupChecklistCard';
import {
  Button,
  Card,
  Money,
  AnimatedCurrency,
  SegmentedPill,
  SegmentedPillOption,
  Skeleton,
  StaggerGrid,
  StaggerItem,
} from '../ui';
import { HealthGauge } from '../gamification/HealthGauge';
import { HealthGaugeCompact } from '../gamification/HealthGaugeCompact';
import { QuickLogAndAnomalyWidget } from './QuickLogAndAnomalyWidget';
import { CashflowCalendarHeatmap } from './CashflowCalendarHeatmap';
import { LazyInView } from '../common/LazyInView';
import { MiniSparkline, MiniProgressRing } from './MiniSparkline';
import { SPRING_FLUID, SPRING_MICRO } from '../../lib/motion-tokens';

const CashFlowChart = lazy(() =>
  import('./CashFlowChart').then((mod) => ({ default: mod.CashFlowChart }))
);
const CategoryExpenseChart = lazy(() =>
  import('./CategoryExpenseChart').then((mod) => ({ default: mod.CategoryExpenseChart }))
);

interface DashboardViewProps {
  onOpenAddTx: () => void;
  onEditTransaction?: (tx: Transaction) => void;
}

type MobileDashboardTab = 'overview' | 'commitments';
type DeepInsightsTab = 'heatmap' | 'health' | 'ai';

const MOBILE_TAB_OPTIONS: SegmentedPillOption<MobileDashboardTab>[] = [
  { value: 'overview', label: 'Overview', icon: <Wallet className="w-3.5 h-3.5" /> },
  { value: 'commitments', label: 'Commitments', icon: <CalendarClock className="w-3.5 h-3.5" /> },
];

const DEEP_INSIGHTS_TABS: SegmentedPillOption<DeepInsightsTab>[] = [
  { value: 'heatmap', label: 'Calendar & Mix', icon: <PieChart className="w-3.5 h-3.5" /> },
  { value: 'health', label: 'Health & Splits', icon: <Activity className="w-3.5 h-3.5" /> },
  { value: 'ai', label: 'AI Insights', icon: <Sparkles className="w-3.5 h-3.5" /> },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenAddTx,
  onEditTransaction,
}) => {
  const isMobile = useMediaQuery('(max-width: 639px)');
  const reduced = useReducedMotion();
  const [mobileTab, setMobileTab] = useState<MobileDashboardTab>('overview');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [deepOpen, setDeepOpen] = useState(false);
  const [deepTab, setDeepTab] = useState<DeepInsightsTab>('heatmap');

  const handleTabChange = useCallback((tab: MobileDashboardTab) => {
    setMobileTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearCategory = useCallback(() => {
    setSelectedCategory(null);
  }, []);

  const handleDeepTabSelect = (tab: DeepInsightsTab) => {
    setDeepTab(tab);
    setDeepOpen(true);
  };

  const {
    isInitialized,
    transactions,
    emergencyFund,
    setCurrentView,
    resetToDemoData,
  } = useFinanceStore(
    useShallow((s) => ({
      isInitialized: s.isInitialized,
      transactions: s.transactions,
      emergencyFund: s.emergencyFund,
      setCurrentView: s.setCurrentView,
      resetToDemoData: s.resetToDemoData,
    }))
  );
  const totalBalance = useTotalBalance();
  const totalNetWorth = useTotalNetWorth();
  const { peerBalanceSummary } = usePeerBalances();
  const {
    totalInvestmentValue,
    totalInvestmentGainLoss,
    totalInvestmentGainLossPct,
  } = useInvestmentMetrics();
  const emergencyFundRunwayMonths = useEmergencyFundRunwayMonths();
  const creditCardAlerts = useCreditCardAlerts();
  const periodMetrics = usePeriodMetrics();
  const periodCategorySpending = usePeriodCategorySpending();
  const {
    income: periodIncome,
    expense: periodExpense,
    net: periodNet,
    savingsRate: periodSavingsRate,
    label: periodLabel,
    shortLabel: periodShortLabel,
    periodMode,
  } = periodMetrics;

  const safeGainLoss = Number.isFinite(totalInvestmentGainLoss) ? totalInvestmentGainLoss : 0;
  const safeGainLossPct = Number.isFinite(totalInvestmentGainLossPct)
    ? totalInvestmentGainLossPct
    : 0;
  const safeSavingsRate = Number.isFinite(periodSavingsRate) ? periodSavingsRate : 0;
  const safeRunwayMonths = useMemo(() => {
    if (Number.isFinite(emergencyFundRunwayMonths)) {
      return `${emergencyFundRunwayMonths.toFixed(1)} mos`;
    }
    return emergencyFundRunwayMonths === Infinity ? '∞ mos' : '0.0 mos';
  }, [emergencyFundRunwayMonths]);

  const byMonth = useFinanceStore((s) => s.byMonth);
  const { cashflowSpark, savingsSpark, runwayPct } = useMemo(() => {
    const keys = Array.from(byMonth.keys()).sort().slice(-6);
    const netArr: number[] = [];
    const rateArr: number[] = [];
    for (const k of keys) {
      const list = byMonth.get(k) || [];
      let mIn = 0;
      let mOut = 0;
      for (const tx of list) {
        if (tx.kind === 'transfer') continue;
        if (tx.type === 'credit') mIn += tx.amount;
        else mOut += tx.amount;
      }
      netArr.push(mIn - mOut);
      rateArr.push(mIn > 0 ? Math.max(-20, Math.min(100, ((mIn - mOut) / mIn) * 100)) : 0);
    }
    const targetM = emergencyFund.targetMonths || 6;
    const pct =
      targetM > 0 && Number.isFinite(emergencyFundRunwayMonths)
        ? Math.min(100, (emergencyFundRunwayMonths / targetM) * 100)
        : 0;
    return { cashflowSpark: netArr, savingsSpark: rateArr, runwayPct: pct };
  }, [byMonth, emergencyFund.targetMonths, emergencyFundRunwayMonths]);

  return (
    <StaggerGrid className="space-y-5 sm:space-y-6">
      {creditCardAlerts.length > 0 && (
        <StaggerItem>
          <CreditCardAlertStrip
            alerts={creditCardAlerts}
            onManageAccounts={() => setCurrentView('accounts')}
          />
        </StaggerItem>
      )}

      {/* Clean Slate Welcome Banner */}
      {isInitialized && transactions.length === 0 && (
        <StaggerItem>
          <Card
            variant="surface"
            padding="none"
            className="relative overflow-hidden rounded-2xl border-primary/30 p-6 sm:p-8 text-ink-1"
          >
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
            <div className="max-w-2xl space-y-3 relative z-10">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                <span>Clean Slate Ready</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight text-ink-1">
                Welcome to your personal INR Wealth Tracker
              </h2>
              <p className="text-sm text-ink-2 leading-relaxed">
                Start building your financial ledger. Log your monthly income, set category budgets, track investments, or import your bank &amp; UPI statement.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  onClick={onOpenAddTx}
                  leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                >
                  Add First Transaction
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setCurrentView('import')}
                  leftIcon={<UploadCloud className="w-4 h-4 text-reward" />}
                >
                  Import Statement (CSV/PDF)
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => resetToDemoData()}
                  className="text-xs text-ink-3 hover:text-ink-1"
                >
                  Load Demo Dataset
                </Button>
              </div>
            </div>
          </Card>
        </StaggerItem>
      )}

      {/* Setup Checklist */}
      <StaggerItem>
        <SetupChecklistCard onOpenAddTx={onOpenAddTx} />
      </StaggerItem>

      {/* ROW 1: HERO NET WORTH BENTO COCKPIT */}
      <StaggerItem className={mobileTab !== 'overview' ? 'hidden sm:block' : ''}>
        <Card
          variant="hero"
          padding="none"
          className="relative overflow-hidden rounded-2xl p-5 sm:p-7"
        >
          {/* Subtle radial ambient glow + gold hairline */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <Wallet className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Total Net Worth
                </span>
                <span
                  className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-sunken border border-line text-ink-2"
                >
                  {periodLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold font-numeric tabular-nums ${
                    periodNet >= 0
                      ? 'bg-positive-tint text-positive'
                      : 'bg-negative-tint text-negative'
                  }`}
                >
                  <TrendingUp className="w-3 h-3" />
                  <AnimatedCurrency value={periodNet} sign="always" compact />
                </span>
              </div>

              <h2 className="font-numeric tabular-nums text-3xl sm:text-5xl font-extrabold tracking-tight text-ink-1 mt-1">
                <AnimatedCurrency value={totalNetWorth} />
              </h2>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs text-ink-3 font-numeric tabular-nums">
                <button
                  type="button"
                  onClick={() => setCurrentView('accounts')}
                  className="hover:text-ink-1 transition-colors cursor-pointer"
                >
                  Liquid Cash:{' '}
                  <Money value={totalBalance} size="xs" tone="neutral" className="font-bold text-ink-1" />
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setCurrentView('investments')}
                  className="hover:text-ink-1 transition-colors cursor-pointer"
                >
                  Invested:{' '}
                  <Money value={totalInvestmentValue} size="xs" tone="neutral" className="font-bold text-ink-1" />{' '}
                  <span className="font-bold text-reward">
                    ({safeGainLoss >= 0 ? '+' : ''}
                    {safeGainLossPct.toFixed(1)}%)
                  </span>
                </button>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <button
                  type="button"
                  onClick={() => setCurrentView('people')}
                  className="hidden sm:inline hover:underline text-primary font-medium cursor-pointer"
                >
                  {peerBalanceSummary.displayText}
                </button>
              </div>
            </div>

            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentView('people')}
                leftIcon={<Users className="w-4 h-4 text-primary" />}
              >
                Split bill
              </Button>
            </div>
          </div>

          {/* 3 Integrated Inline KPI Mini-Metrics */}
          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-5 border-t border-line">
            <Card
              variant="sunken"
              padding="sm"
              interactive
              onClick={() => setCurrentView('transactions')}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Cashflow ({periodShortLabel})
                </p>
                <div className="mt-1">
                  <AnimatedCurrency
                    value={periodNet}
                    sign="always"
                    className={`text-xl font-extrabold ${
                      periodNet >= 0 ? 'text-positive' : 'text-negative'
                    }`}
                  />
                </div>
                <p className="text-xs text-ink-3 mt-0.5 truncate">
                  <Money value={periodIncome} size="xs" tone="positive" sign="always" compact /> in ·{' '}
                  <Money value={periodExpense} size="xs" tone="expense" compact /> out
                </p>
              </div>
              <MiniSparkline
                data={cashflowSpark}
                color={periodNet >= 0 ? 'var(--positive)' : 'var(--negative)'}
                width={64}
                height={26}
              />
            </Card>

            <Card
              variant="sunken"
              padding="sm"
              interactive
              onClick={() => setCurrentView('budgets')}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Savings Rate ({periodShortLabel})
                </p>
                <div className="mt-1 text-xl font-extrabold font-numeric tabular-nums text-ink-1">
                  {safeSavingsRate.toFixed(1)}%
                </div>
                <p className="text-xs text-ink-3 mt-0.5 truncate">
                  {safeSavingsRate >= 25 ? `Healthy cushion · ${periodLabel}` : `Target 25%+ · ${periodLabel}`}
                </p>
              </div>
              <MiniSparkline
                data={savingsSpark}
                color="var(--primary)"
                width={64}
                height={26}
              />
            </Card>

            <Card
              variant="sunken"
              padding="sm"
              interactive
              onClick={() => setCurrentView('emergency')}
              className="flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-3">
                  Liquid Runway
                </p>
                <div className="mt-1 text-xl font-extrabold font-numeric tabular-nums text-ink-1">
                  {safeRunwayMonths}
                </div>
                <p className="text-xs text-ink-3 mt-0.5 truncate">
                  <Money value={emergencyFund.currentSaved} size="xs" compact /> saved · {emergencyFund.targetMonths}m goal
                </p>
              </div>
              <MiniProgressRing
                percent={runwayPct}
                size={34}
                strokeWidth={3.5}
                color="var(--positive)"
              />
            </Card>
          </div>
        </Card>
      </StaggerItem>

      {/* MOBILE SEGMENTED VIEW SWITCHER */}
      <div className="sm:hidden sticky top-14 z-20 -mx-4 px-4 py-2 bg-app/95 transition-colors">
        <SegmentedPill
          options={MOBILE_TAB_OPTIONS}
          value={mobileTab}
          onChange={handleTabChange}
          layoutId="mobile-dashboard-segment"
          size="md"
          className="w-full grid grid-cols-2"
          ariaLabel="Mobile dashboard view mode"
        />
      </div>

      {/* MOBILE CONTENT */}
      <div className="sm:hidden space-y-4">
        {isMobile && mobileTab === 'overview' && (
          <>
            <QuickLogAndAnomalyWidget
              onSelectCategoryFilter={setSelectedCategory}
              onOpenFullAddModal={onOpenAddTx}
            />
            <LazyInView minHeight={280} rootMargin="120px">
              <Suspense fallback={<Skeleton className="h-[280px] w-full rounded-2xl" />}>
                <CashFlowChart
                  selectedCategory={selectedCategory}
                  onClearCategory={handleClearCategory}
                />
              </Suspense>
            </LazyInView>
            <BudgetHealthWidget
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
            <RecentTransactions onEditTransaction={onEditTransaction} />
            <HealthGaugeCompact />
          </>
        )}
        {isMobile && mobileTab === 'commitments' && (
          <>
            <RecurringBillsCard />
            <CashFlowRunwayCard />
            <OwedSummaryWidget />
            <CashflowCalendarHeatmap onOpenAddTx={onOpenAddTx} />
            <LazyInView minHeight={280} rootMargin="120px">
              <Suspense fallback={<Skeleton className="h-[280px] w-full rounded-2xl" />}>
                <CategoryExpenseChart
                  periodMode={periodMode}
                  periodLabel={periodLabel}
                  periodExpense={periodExpense}
                  periodCategories={periodCategorySpending}
                />
              </Suspense>
            </LazyInView>
            <AIInsightsWidget />
          </>
        )}
      </div>

      {/* DESKTOP BENTO GRID */}
      {!isMobile && (
        <div className="hidden sm:block space-y-6">
          {/* ROW 2: 2-Column Bento Split (CashFlowChart + BudgetHealthWidget) */}
          <StaggerItem className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7">
              <LazyInView minHeight={340} rootMargin="100px">
                <Suspense fallback={<Skeleton className="h-[340px] w-full rounded-2xl" />}>
                  <CashFlowChart
                    selectedCategory={selectedCategory}
                    onClearCategory={handleClearCategory}
                  />
                </Suspense>
              </LazyInView>
            </div>
            <div className="lg:col-span-5">
              <BudgetHealthWidget
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />
            </div>
          </StaggerItem>

          {/* ROW 3: Compact Action Rail (QuickLog, Upcoming Bills, Recent Transactions) */}
          <StaggerItem className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-12">
              <QuickLogAndAnomalyWidget
                onSelectCategoryFilter={setSelectedCategory}
                onOpenFullAddModal={onOpenAddTx}
              />
            </div>
            <div className="lg:col-span-5">
              <RecurringBillsCard />
            </div>
            <div className="lg:col-span-7">
              <RecentTransactions onEditTransaction={onEditTransaction} />
            </div>
          </StaggerItem>

          {/* COLLAPSIBLE / TABBED DEEP INSIGHTS BAND */}
          <StaggerItem>
            <div className="surface-card rounded-2xl overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 bg-sunken/40 border-b border-line/70">
                <button
                  type="button"
                  onClick={() => setDeepOpen((o) => !o)}
                  className="flex items-center gap-2 text-left cursor-pointer group"
                >
                  <m.span
                    animate={{ rotate: deepOpen ? 180 : 0 }}
                    transition={reduced ? { duration: 0 } : SPRING_MICRO}
                    className="inline-flex text-ink-3 group-hover:text-ink-1"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </m.span>
                  <div>
                    <h3 className="text-sm font-bold text-ink-1 leading-tight">
                      Deep Insights
                    </h3>
                    <p className="text-xs text-ink-3">
                      Calendar heatmap, category mix, health gauge, splits &amp; AI advisor
                    </p>
                  </div>
                </button>

                <SegmentedPill
                  options={DEEP_INSIGHTS_TABS}
                  value={deepTab}
                  onChange={handleDeepTabSelect}
                  layoutId="dashboard-deep-insights-tab"
                  size="sm"
                  ariaLabel="Deep Insights section"
                />
              </div>

              <AnimatePresence initial={false}>
                {deepOpen && (
                  <m.div
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={reduced ? { duration: 0 } : SPRING_FLUID}
                    className="p-5"
                  >
                    {deepTab === 'heatmap' && (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div className="lg:col-span-7">
                          <CashflowCalendarHeatmap onOpenAddTx={onOpenAddTx} />
                        </div>
                        <div className="lg:col-span-5">
                          <Suspense fallback={<Skeleton className="h-[340px] w-full rounded-2xl" />}>
                            <CategoryExpenseChart
                              periodMode={periodMode}
                              periodLabel={periodLabel}
                              periodExpense={periodExpense}
                              periodCategories={periodCategorySpending}
                            />
                          </Suspense>
                        </div>
                      </div>
                    )}

                    {deepTab === 'health' && (
                      <div className="space-y-6">
                        <HealthGauge />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <CashFlowRunwayCard />
                          <OwedSummaryWidget />
                        </div>
                      </div>
                    )}

                    {deepTab === 'ai' && <AIInsightsWidget />}
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          </StaggerItem>
        </div>
      )}
    </StaggerGrid>
  );
};
