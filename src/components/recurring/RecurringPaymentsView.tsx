import React, { useState, useMemo } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  Plus,
  CalendarClock,
  CheckCircle2,
  AlertCircle,
  Pause,
  Play,
  Edit3,
  Trash2,
  Search,
  CalendarCheck,
  CreditCard,
  History,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useRecurringMetrics } from '../../store/hooks';
import { RecurringPayment } from '../../types/finance';
import { Money, SegmentedPill, type SegmentedPillOption, AnimatedCurrency } from '../ui';
import { formatDate, getCurrentMonthYear } from '../../utils/date';
import { calculateMonthlyEquivalent, getPaymentSchedule } from '../../utils/recurringDates';
import { IconRenderer } from '../common/IconRenderer';
import { EmptyState } from '../ui/EmptyState';
import { RecurringPaymentModal } from './RecurringPaymentModal';
import { MarkPaidModal } from './MarkPaidModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import { CashflowCalendarHeatmap } from '../dashboard/CashflowCalendarHeatmap';
import { SPRING_BOUNCY, SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type FilterTab = 'all' | 'active' | 'paused';

export const RecurringPaymentsView: React.FC = () => {
  const { showToast } = useToast();
  const reduced = useReducedMotion();
  const [paymentToDelete, setPaymentToDelete] = useState<RecurringPayment | null>(null);
  const {
    recurringPayments,
    recurringPaymentLogs,
    categories,
    addRecurringPayment,
    updateRecurringPayment,
    deleteRecurringPayment,
    pauseRecurringPayment,
    markRecurringPaymentPaid,
  } = useFinanceStore(
    useShallow((s) => ({
      recurringPayments: s.recurringPayments,
      recurringPaymentLogs: s.recurringPaymentLogs,
      categories: s.categories,
      addRecurringPayment: s.addRecurringPayment,
      updateRecurringPayment: s.updateRecurringPayment,
      deleteRecurringPayment: s.deleteRecurringPayment,
      pauseRecurringPayment: s.pauseRecurringPayment,
      markRecurringPaymentPaid: s.markRecurringPaymentPaid,
    }))
  );
  const {
    upcomingRecurringPayments,
    overdueRecurringPayments,
    totalMonthlyRecurringCommitment,
  } = useRecurringMetrics();

  const [isFormModalOpen, setIsFormModalOpen] = useState<boolean>(false);
  const [selectedPaymentForEdit, setSelectedPaymentForEdit] = useState<RecurringPayment | null>(null);
  const [isMarkPaidModalOpen, setIsMarkPaidModalOpen] = useState<boolean>(false);
  const [paymentForMarkPaid, setPaymentForMarkPaid] = useState<RecurringPayment | null>(null);
  const [targetDueDateForMarkPaid, setTargetDueDateForMarkPaid] = useState<string>('');
  const [recentlyPaidId, setRecentlyPaidId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedPaymentId, setExpandedPaymentId] = useState<string | null>(null);

  const { monthName, key: currentMonthKey } = getCurrentMonthYear();
  const categoryMap = useMemo(() => new Map(categories.map(c => [c.name.toLowerCase(), c])), [categories]);

  const paidThisMonthTotal = useMemo(
    () =>
      recurringPaymentLogs
        .filter(log => log.paidDate && log.paidDate.startsWith(currentMonthKey))
        .reduce((sum, log) => sum + log.amount, 0),
    [recurringPaymentLogs, currentMonthKey]
  );

  const activeCount = useMemo(() => recurringPayments.filter(p => p.isActive).length, [recurringPayments]);
  const pausedCount = recurringPayments.length - activeCount;

  const filterOptions = useMemo<SegmentedPillOption<FilterTab>[]>(
    () => [
      { value: 'all', label: 'All', badge: recurringPayments.length },
      { value: 'active', label: 'Active', badge: activeCount },
      { value: 'paused', label: 'Paused', badge: pausedCount },
    ],
    [recurringPayments.length, activeCount, pausedCount]
  );

  const filteredPayments = useMemo(() => {
    return recurringPayments.filter(p => {
      if (activeTab === 'active' && !p.isActive) return false;
      if (activeTab === 'paused' && p.isActive) return false;
      if (selectedCategory !== 'all' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(query);
        const matchesCategory = p.category.toLowerCase().includes(query);
        const matchesNotes = p.notes ? p.notes.toLowerCase().includes(query) : false;
        if (!matchesName && !matchesCategory && !matchesNotes) return false;
      }
      return true;
    });
  }, [recurringPayments, activeTab, selectedCategory, searchQuery]);

  const handleOpenAdd = () => {
    setSelectedPaymentForEdit(null);
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (payment: RecurringPayment) => {
    setSelectedPaymentForEdit(payment);
    setIsFormModalOpen(true);
  };

  const handleSavePayment = (data: Omit<RecurringPayment, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (selectedPaymentForEdit) updateRecurringPayment(selectedPaymentForEdit.id, data);
    else addRecurringPayment(data);
  };

  const handleOpenMarkPaid = (payment: RecurringPayment, dueDate: string) => {
    setPaymentForMarkPaid(payment);
    setTargetDueDateForMarkPaid(dueDate);
    setIsMarkPaidModalOpen(true);
  };

  return (
    <div className="space-y-6 w-full pb-16">
      {/* Hero Overview */}
      <div className="relative overflow-hidden rounded-2xl surface-card text-ink-1 p-4 sm:p-8">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                <CalendarClock className="h-4 w-4" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                Fixed Commitments &amp; Bills
              </span>
            </div>
            <p className="text-xs text-ink-3 mb-1">Normalized Monthly Obligation</p>
            <div className="flex items-baseline gap-3">
              <AnimatedCurrency value={totalMonthlyRecurringCommitment} className="text-3xl sm:text-4xl font-extrabold text-ink-1" />
              <span className="text-sm font-semibold text-ink-3">/ month</span>
            </div>
            <p className="mt-2 text-xs text-ink-3">
              {activeCount} active commitments • <Money value={paidThisMonthTotal} size="xs" /> paid so far in {monthName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-primary hover:opacity-95 text-on-primary px-5 py-3 text-sm font-bold shadow-sm transition-opacity active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>New Recurring Bill</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-6 grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-line">
          <div className="rounded-2xl surface-sunken p-3.5">
            <span className="text-xs text-ink-3">Active Commitments</span>
            <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">{activeCount}</p>
          </div>
          <div className="rounded-2xl surface-sunken p-3.5">
            <span className="text-xs text-ink-3">Upcoming (Next 30d)</span>
            <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">{upcomingRecurringPayments.length}</p>
          </div>
          <div className="rounded-2xl surface-sunken p-3.5">
            <span className="text-xs text-ink-3">Overdue Alerts</span>
            <p className={`text-lg font-bold font-numeric mt-0.5 ${overdueRecurringPayments.length > 0 ? 'text-negative' : 'text-ink-1'}`}>
              {overdueRecurringPayments.length}
            </p>
          </div>
          <div className="rounded-2xl surface-sunken p-3.5">
            <span className="text-xs text-ink-3">Paused</span>
            <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">{pausedCount}</p>
          </div>
        </div>

        {/* 30-Day Upcoming Bill Timeline Strip */}
        {upcomingRecurringPayments.length > 0 && (
          <div className="mt-5 pt-5 border-t border-line space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-ink-3">30-Day Bill Timeline</span>
              <span className="text-ink-3 font-numeric">Today → +30d</span>
            </div>
            <div className="relative flex gap-2 overflow-x-auto pb-1">
              {upcomingRecurringPayments
                .slice()
                .sort((a, b) => a.daysUntilDue - b.daysUntilDue)
                .map((item) => (
                  <button
                    key={`tl-${item.id}-${item.nextDueDate}`}
                    type="button"
                    onClick={() => handleOpenMarkPaid(item, item.nextDueDate)}
                    className={`shrink-0 flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      item.daysUntilDue === 0
                        ? 'bg-warning-tint border-warning/40 text-ink-1'
                        : 'bg-sunken hover:bg-primary-tint/50 border-line text-ink-1'
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-numeric ${
                        item.daysUntilDue === 0
                          ? 'bg-warning text-app'
                          : 'bg-surface border border-line text-ink-2'
                      }`}
                    >
                      {item.daysUntilDue === 0 ? 'Today' : `D+${item.daysUntilDue}`}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate max-w-[120px]">{item.name}</p>
                      <Money value={item.amount} size="xs" tone="neutral" className="font-semibold text-ink-2" />
                    </div>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Monthly Bill & Cashflow Heatmap */}
      <CashflowCalendarHeatmap />

      {/* Overdue Alerts Section */}
      {overdueRecurringPayments.length > 0 && (
        <div className="rounded-2xl border border-negative/30 bg-negative-tint/60 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-negative">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <h3 className="font-bold text-base">Overdue Payments Requiring Attention</h3>
            <span className="ml-auto rounded-full bg-negative/15 px-2.5 py-0.5 text-xs font-black text-negative">
              {overdueRecurringPayments.length} Overdue
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {overdueRecurringPayments.map(item => {
              const cat = categoryMap.get(item.category.toLowerCase());
              return (
                <div
                  key={`overdue-${item.id}-${item.dueDate}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-4 border border-negative/30 shadow-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white font-bold"
                      style={{ backgroundColor: cat?.color || 'var(--negative)' }}
                    >
                      <IconRenderer name={cat?.icon || 'Tag'} className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-ink-1 truncate">{item.name}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="inline-flex items-center rounded-lg bg-negative-tint px-1.5 py-0.5 text-xs font-semibold text-negative font-numeric">
                          {item.daysOverdue === 0 ? 'Due Today' : `${item.daysOverdue}d overdue`}
                        </span>
                        <span className="text-xs text-ink-3">Due {formatDate(item.dueDate)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <Money value={item.amount} size="sm" tone="negative" />
                    <button
                      type="button"
                      onClick={() => handleOpenMarkPaid(item, item.dueDate)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-primary hover:opacity-90 px-3.5 py-2 text-xs font-bold text-on-primary shadow-xs cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Pay</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Upcoming Due Shelf */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-ink-1 tracking-tight">Upcoming Due Schedule</h3>
            <p className="text-xs text-ink-3">Bills, subscriptions, and investments scheduled in the next 30 days</p>
          </div>
          <span className="text-xs font-semibold text-ink-3">{upcomingRecurringPayments.length} upcoming</span>
        </div>

        {upcomingRecurringPayments.length === 0 ? (
          <div className="rounded-2xl surface-card p-8 text-center">
            <CalendarCheck className="mx-auto h-10 w-10 text-positive mb-2" />
            <h4 className="font-bold text-ink-1">All Caught Up!</h4>
            <p className="text-xs text-ink-3 mt-1 max-w-sm mx-auto">
              No pending recurring payments scheduled for the rest of this cycle.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingRecurringPayments.map(item => {
              const cat = categoryMap.get(item.category.toLowerCase());
              const isDueToday = item.daysUntilDue === 0;
              const isDueSoon = item.daysUntilDue <= 3;
              const justPaid = recentlyPaidId === item.id;

              return (
                <div
                  key={`upcoming-${item.id}-${item.nextDueDate}`}
                  className={`group relative rounded-2xl border p-5 surface-card transition-colors ${
                    isDueToday ? 'border-warning/60 ring-1 ring-warning/25' : 'border-line hover:border-primary/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white font-bold shadow-xs"
                        style={{ backgroundColor: cat?.color || 'var(--primary)' }}
                      >
                        <IconRenderer name={cat?.icon || 'Tag'} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-ink-1 truncate">{item.name}</h4>
                        <p className="text-xs text-ink-3 truncate">{item.category} • {item.frequency}</p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold font-numeric ${
                        isDueToday
                          ? 'bg-warning-tint text-warning border border-warning/30'
                          : isDueSoon
                          ? 'bg-reward-tint text-reward'
                          : 'bg-sunken text-ink-2'
                      }`}
                    >
                      {isDueToday ? 'Due Today' : item.daysUntilDue === 1 ? 'Due Tomorrow' : `In ${item.daysUntilDue} days`}
                    </span>
                  </div>

                  <div className="mt-4 pt-4 border-t border-line flex items-center justify-between">
                    <div>
                      <span className="text-xs text-ink-3 block">Due Date</span>
                      <span className="text-xs font-semibold font-numeric text-ink-2">{formatDate(item.nextDueDate)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-ink-3 block">Amount</span>
                      <Money value={item.amount} size="sm" tone={isDueToday ? 'negative' : 'neutral'} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <m.button
                      type="button"
                      whileTap={reduced ? undefined : { scale: 0.96 }}
                      onClick={() => handleOpenMarkPaid(item, item.nextDueDate)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary hover:opacity-95 py-2 px-3 text-xs font-bold text-on-primary transition-opacity cursor-pointer"
                    >
                      <m.span
                        key={justPaid ? 'paid' : 'idle'}
                        initial={justPaid && !reduced ? { scale: 0.4, rotate: -20 } : undefined}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={SPRING_BOUNCY}
                        className="inline-flex"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </m.span>
                      <span>{justPaid ? 'Paid!' : 'Mark Paid'}</span>
                    </m.button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(item)}
                      className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:bg-sunken transition-colors cursor-pointer"
                      title="Edit Commitment"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All Declared Recurring Commitments */}
      <div className="rounded-2xl surface-card p-4 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-ink-1 tracking-tight">All Recurring Commitments</h3>
            <p className="text-xs text-ink-3">Manage your templates, pause subscriptions, or inspect payment histories</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SegmentedPill
              options={filterOptions}
              value={activeTab}
              onChange={setActiveTab}
              layoutId="recurring-filter-pill"
              size="sm"
              ariaLabel="Filter recurring commitments"
            />
            <select
              value={selectedCategory}
              onChange={e => setSelectedCategory(e.target.value)}
              className="rounded-xl border border-line bg-sunken px-3 py-1.5 text-xs font-semibold text-ink-2 focus:outline-none"
            >
              <option value="all">All Categories</option>
              {categories.map(c => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Search input */}
        <div className="relative mb-4">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by commitment name, category, or notes..."
            className="w-full rounded-2xl border border-line bg-sunken pl-10 pr-4 py-2 text-xs text-ink-1 placeholder:text-ink-3 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {recurringPayments.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No recurring bills or subscriptions"
            description="Track your monthly SIPs, rent, Netflix, insurance EMIs and utility bills with automatic cycle projections."
            actionLabel="Add Recurring Bill"
            onAction={handleOpenAdd}
          />
        ) : filteredPayments.length === 0 ? (
          <div className="p-8 text-center text-ink-3 text-xs">
            No recurring commitments match the selected filters.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {filteredPayments.map(payment => {
              const cat = categoryMap.get(payment.category.toLowerCase());
              const schedule = getPaymentSchedule(payment, recurringPaymentLogs);
              const monthlyEquivalent = calculateMonthlyEquivalent(payment.amount, payment.frequency);
              const isExpanded = expandedPaymentId === payment.id;
              const logs = recurringPaymentLogs
                .filter(l => l.recurringPaymentId === payment.id)
                .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

              return (
                <div key={payment.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white font-bold shadow-xs"
                        style={{ backgroundColor: cat?.color || 'var(--primary)' }}
                      >
                        <IconRenderer name={cat?.icon || 'Tag'} className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-sm text-ink-1 truncate">{payment.name}</h4>
                          {!payment.isActive && (
                            <span className="rounded-lg bg-sunken px-1.5 py-0.5 text-xs font-bold text-ink-2">Paused</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-ink-3">
                          <span className="font-medium">{payment.category}</span>
                          <span>•</span>
                          <span className="capitalize">{payment.frequency}</span>
                          {payment.dayOfMonth && (<><span>•</span><span>Day {payment.dayOfMonth}</span></>)}
                          {payment.paymentMethod && (
                            <>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <CreditCard className="h-3 w-3" />
                                {payment.paymentMethod}
                              </span>
                            </>
                          )}
                        </div>
                        {payment.notes && (
                          <p className="mt-1 text-xs text-ink-3 italic truncate max-w-md">{payment.notes}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-x-4 gap-y-3 sm:shrink-0">
                      <div className="text-left sm:text-right">
                        <Money value={payment.amount} size="sm" />
                        {payment.frequency !== 'monthly' && (
                          <div className="text-xs text-ink-3 flex items-center justify-start sm:justify-end gap-1">
                            <span>≈</span>
                            <Money value={monthlyEquivalent} size="xs" />
                            <span>/mo</span>
                          </div>
                        )}
                        {schedule.activeDueDate && payment.isActive && (
                          <p className="text-xs text-ink-3">
                            {schedule.isOverdue ? (
                              <span className="text-negative font-medium">Overdue: {formatDate(schedule.activeDueDate)}</span>
                            ) : (
                              <span>Next: {formatDate(schedule.activeDueDate)}</span>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-1.5">
                        {payment.isActive && schedule.activeDueDate && (
                          <m.button
                            type="button"
                            whileTap={reduced ? undefined : { scale: 0.94 }}
                            onClick={() => handleOpenMarkPaid(payment, schedule.activeDueDate!)}
                            className="inline-flex h-9 w-9 sm:h-auto sm:w-auto items-center justify-center gap-1 rounded-xl bg-positive-tint text-positive border border-positive/25 hover:opacity-90 px-2.5 py-1.5 text-xs font-bold transition-opacity cursor-pointer"
                            title="Mark as Paid"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Pay</span>
                          </m.button>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedPaymentId(prev => (prev === payment.id ? null : payment.id))}
                          className={`flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                            isExpanded
                              ? 'bg-primary-tint border-primary/30 text-primary'
                              : 'border-line text-ink-3 hover:bg-sunken'
                          }`}
                          title="View Payment Logs"
                        >
                          <History className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => pauseRecurringPayment(payment.id)}
                          className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:bg-sunken transition-colors cursor-pointer"
                          title={payment.isActive ? 'Pause Commitment' : 'Resume Commitment'}
                        >
                          {payment.isActive ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 text-positive" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(payment)}
                          className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:bg-sunken transition-colors cursor-pointer"
                          title="Edit Commitment"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setPaymentToDelete(payment)}
                          className="flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors cursor-pointer"
                          title="Delete Commitment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Animated Payment History Drawer */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <m.div
                        initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                        transition={reduced ? { duration: 0 } : SPRING_FLUID}
                        className="mt-3.5 rounded-2xl surface-sunken p-4"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <History className="h-4 w-4 text-reward" />
                            <h5 className="text-xs font-bold uppercase tracking-wider text-ink-2">
                              Payment Logs History ({logs.length})
                            </h5>
                          </div>
                          <span className="text-xs text-ink-3">
                            {logs.length > 0 ? 'Recorded payments for this commitment' : 'No records yet'}
                          </span>
                        </div>

                        {logs.length === 0 ? (
                          <p className="text-xs text-ink-3 italic py-2">
                            No payments have been logged yet for this commitment.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {logs.map(log => (
                              <div
                                key={log.id}
                                className="flex items-center justify-between rounded-xl bg-surface p-2.5 border border-line text-xs"
                              >
                                <div className="flex items-center gap-3">
                                  <CheckCircle2 className="h-4 w-4 text-positive shrink-0" />
                                  <div>
                                    <span className="font-semibold text-ink-1">
                                      Cycle Due: {formatDate(log.dueDate)}
                                    </span>
                                    {log.paidDate && (
                                      <p className="text-xs text-ink-3">Paid on {formatDate(log.paidDate)}</p>
                                    )}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <Money value={log.amount} size="sm" />
                                  {log.linkedTransactionId && (
                                    <p className="text-xs text-positive font-medium">Ledger Linked</p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </m.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <RecurringPaymentModal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        initialPayment={selectedPaymentForEdit}
        onSave={handleSavePayment}
      />

      <MarkPaidModal
        isOpen={isMarkPaidModalOpen}
        onClose={() => setIsMarkPaidModalOpen(false)}
        payment={paymentForMarkPaid}
        targetDueDate={targetDueDateForMarkPaid}
        onConfirm={(paymentId, dueDate, actualAmount, createTransaction, paymentMethod, paidDate) => {
          markRecurringPaymentPaid(
            paymentId,
            dueDate,
            actualAmount,
            undefined,
            createTransaction,
            paymentMethod,
            paidDate
          );
          setRecentlyPaidId(paymentId);
          window.setTimeout(() => setRecentlyPaidId(null), 1600);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(paymentToDelete)}
        title="Delete Recurring Bill"
        message={paymentToDelete ? `Are you sure you want to delete "${paymentToDelete.name}"? All associated payment history for this commitment will also be removed.` : ''}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (paymentToDelete) {
            deleteRecurringPayment(paymentToDelete.id);
            showToast('info', 'Bill Deleted', `Recurring commitment "${paymentToDelete.name}" was removed.`);
            setPaymentToDelete(null);
          }
        }}
        onCancel={() => setPaymentToDelete(null)}
      />
    </div>
  );
};
