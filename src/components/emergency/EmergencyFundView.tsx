import React, { useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { ShieldCheck, Plus, ArrowDownLeft, ArrowUpRight, Sliders, Calendar, Shield } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useEmergencyFundRunwayMonths } from '../../store/hooks';
import { formatDate } from '../../utils/date';
import { AnimatedCurrency } from '../ui/AnimatedCurrency';
import { EmergencyContributionModal } from './EmergencyContributionModal';
import { Button, Card, Money, Stat, Progress, StaggerGrid, StaggerItem } from '../ui';
import { SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface EmergencyFundSettingsProps {
  initialTargetMonths: number;
  initialManualTarget?: number;
  onSave: (targetMonths: number, manualTarget?: number) => void;
  onCancel: () => void;
}

const EmergencyFundSettings: React.FC<EmergencyFundSettingsProps> = ({
  initialTargetMonths,
  initialManualTarget,
  onSave,
  onCancel,
}) => {
  const [targetMonths, setTargetMonths] = useState(initialTargetMonths);
  const [manualTarget, setManualTarget] = useState(initialManualTarget ? initialManualTarget.toString() : '');

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = manualTarget ? parseFloat(manualTarget) : undefined;
    onSave(targetMonths, parsedTarget);
  };

  return (
    <Card variant="sunken" padding="none" className="mt-6 p-5 rounded-2xl">
      <form onSubmit={handleSaveSettings} className="space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-ink-3 flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5" /> Customize Emergency Target
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-2 mb-1.5">
              Target Duration (Months of Expenses)
            </label>
            <select
              value={targetMonths}
              onChange={e => setTargetMonths(parseInt(e.target.value))}
              className="w-full py-2.5 px-3.5 bg-surface border border-line rounded-xl text-sm text-ink-1 focus:outline-none focus:border-primary"
            >
              <option value={3}>3 Months (Aggressive / High Job Security)</option>
              <option value={6}>6 Months (Standard Recommended)</option>
              <option value={9}>9 Months (Conservative / Single Earner)</option>
              <option value={12}>12 Months (Freelancer / Business Owner)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-2 mb-1.5">
              Custom Target Amount (INR ₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={manualTarget}
              onChange={e => setManualTarget(e.target.value)}
              placeholder="e.g. 360000"
              className="w-full py-2.5 px-3.5 bg-surface border border-line rounded-xl text-sm text-ink-1 font-numeric focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" size="sm">
            Save Settings
          </Button>
        </div>
      </form>
    </Card>
  );
};

export const EmergencyFundView: React.FC = () => {
  const reduced = useReducedMotion();
  const { emergencyFund, updateEmergencySettings } = useFinanceStore(
    useShallow((s) => ({
      emergencyFund: s.emergencyFund,
      updateEmergencySettings: s.updateEmergencySettings,
    }))
  );
  const emergencyFundRunwayMonths = useEmergencyFundRunwayMonths();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const targetMonthsCount = emergencyFund.targetMonths || 6;
  const baselineExpense = emergencyFund.monthlyExpenseBaseline || 50000;
  const effectiveTarget = emergencyFund.manualTargetAmount || (targetMonthsCount * baselineExpense) || 150000;
  const percentFunded = effectiveTarget > 0 ? Math.min(100, Math.round((emergencyFund.currentSaved / effectiveTarget) * 100)) : 0;
  const deficit = Math.max(0, effectiveTarget - emergencyFund.currentSaved);

  const runwayScaleMax = Math.max(12, targetMonthsCount);
  const runwayMonthsNum = Number.isFinite(emergencyFundRunwayMonths) ? emergencyFundRunwayMonths : 0;
  const milestones = [3, 6, 12];

  const formatRunwayMonths = (months: number, saved: number): string => {
    if (!Number.isFinite(months) || isNaN(months) || (months === 0 && saved > 0)) {
      return saved > 0 ? '> 24' : '0.0';
    }
    if (months > 24) return '> 24';
    return months.toFixed(1);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Hero Banner */}
      <Card variant="hero" padding="none" className="p-4 sm:p-8 rounded-2xl">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Progress
              type="ring"
              value={emergencyFund.currentSaved}
              max={effectiveTarget}
              tone="auto"
              size="lg"
            />
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                  EMERGENCY SAFETY RESERVE
                </span>
              </div>
              <p className="text-xs text-ink-3 mb-1">Secured Liquid Cash Runway</p>
              <div className="flex items-baseline gap-3">
                <h2 className="text-3xl sm:text-4xl font-black font-numeric tracking-tight text-ink-1">
                  <AnimatedCurrency value={emergencyFund.currentSaved} />
                </h2>
                <span className={`text-sm font-semibold ${
                  percentFunded >= 100 ? 'text-positive' : percentFunded >= 50 ? 'text-warning' : 'text-negative'
                }`}>
                  {percentFunded}% funded
                </span>
              </div>
              <p className="mt-2 text-xs text-ink-3 flex items-center gap-1 flex-wrap">
                <span>Secures</span>
                <span className="font-numeric font-bold text-ink-1">{formatRunwayMonths(emergencyFundRunwayMonths, emergencyFund.currentSaved)}</span>
                <span>months of baseline expenses • Goal: {emergencyFund.targetMonths} months (</span>
                <Money value={effectiveTarget} size="xs" />
                <span>)</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="secondary"
              size="md"
              leftIcon={<Sliders className="w-4 h-4 text-ink-3" />}
              onClick={() => setIsSettingsOpen(!isSettingsOpen)}
            >
              Adjust Target
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4 stroke-[2.5]" />}
              onClick={() => setIsModalOpen(true)}
            >
              Log Contribution
            </Button>
          </div>
        </div>

        {/* Collapsible Settings Drawer */}
        <AnimatePresence initial={false}>
          {isSettingsOpen && (
            <m.div
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={reduced ? { duration: 0 } : SPRING_FLUID}
            >
              <EmergencyFundSettings
                initialTargetMonths={emergencyFund.targetMonths || 6}
                initialManualTarget={emergencyFund.manualTargetAmount}
                onSave={(months, target) => {
                  updateEmergencySettings(months, target);
                  setIsSettingsOpen(false);
                }}
                onCancel={() => setIsSettingsOpen(false)}
              />
            </m.div>
          )}
        </AnimatePresence>

        {/* 3–6–12 Month Runway Milestone Track */}
        <div className="mt-6 pt-5 border-t border-line space-y-2">
          <div className="flex justify-between items-center text-xs text-ink-3 font-medium">
            <span className="font-numeric font-semibold text-ink-2">
              {runwayMonthsNum.toFixed(1)} mo runway secured
            </span>
            <span>
              {deficit > 0 ? (
                <span className="inline-flex items-center gap-1 font-numeric">
                  <Money value={deficit} size="xs" />
                  <span>to reach goal</span>
                </span>
              ) : (
                <span className="text-positive font-bold">100% Fully Funded</span>
              )}
            </span>
          </div>

          <div className="relative pt-1 pb-5">
            <Progress
              value={Math.min(runwayMonthsNum, runwayScaleMax)}
              max={runwayScaleMax}
              tone={runwayMonthsNum >= 6 ? 'positive' : runwayMonthsNum >= 3 ? 'warning' : 'negative'}
              size="md"
            />
            {milestones.map((mCount) => {
              const pct = (mCount / runwayScaleMax) * 100;
              const reached = runwayMonthsNum >= mCount;
              return (
                <div
                  key={mCount}
                  className="absolute top-0 bottom-0 flex flex-col items-center pointer-events-none"
                  style={{ left: `${pct}%`, transform: 'translateX(-50%)' }}
                >
                  <div className={`w-[2px] h-4 rounded-full ${reached ? 'bg-positive' : 'bg-line-input/60'}`} />
                  <span
                    className={`mt-1 text-[10px] font-bold font-numeric whitespace-nowrap ${
                      reached ? 'text-positive' : 'text-ink-3'
                    }`}
                  >
                    {mCount}m
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 Metric Pillars */}
        <StaggerGrid className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 pt-6 border-t border-line">
          <StaggerItem index={0}>
            <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
              <Stat label="Current Saved" value={emergencyFund.currentSaved} moneyProps={{ compact: true }} />
            </Card>
          </StaggerItem>
          <StaggerItem index={1}>
            <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
              <Stat label="Target Fund" value={effectiveTarget} moneyProps={{ compact: true, tone: 'positive' }} />
            </Card>
          </StaggerItem>
          <StaggerItem index={2}>
            <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
              <Stat label="Runway Secured" value={`${formatRunwayMonths(emergencyFundRunwayMonths, emergencyFund.currentSaved)} Months`} />
            </Card>
          </StaggerItem>
          <StaggerItem index={3}>
            <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
              <Stat
                label="Shield Status"
                value={
                  <span className={percentFunded >= 100 ? 'text-positive' : percentFunded >= 50 ? 'text-warning' : 'text-negative'}>
                    {percentFunded >= 100 ? 'Fully Shielded' : percentFunded >= 50 ? 'Moderate Cushion' : 'Under Target'}
                  </span>
                }
              />
            </Card>
          </StaggerItem>
        </StaggerGrid>
      </Card>

      {/* Contribution & Withdrawal History */}
      <Card variant="surface" padding="none" className="rounded-2xl p-5 sm:p-7">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-ink-1">Contribution &amp; Activity Log</h3>
            <p className="text-xs text-ink-3 mt-0.5">Historical ledger of safety deposits and emergency withdrawals</p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sunken text-ink-2 border border-line">
            {emergencyFund.contributions.length} records
          </span>
        </div>

        {emergencyFund.contributions.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-line rounded-2xl">
            <Shield className="w-10 h-10 text-ink-3 mx-auto mb-2" />
            <p className="text-xs text-ink-3">
              No contributions logged yet. Click &ldquo;Log Contribution&rdquo; to record your first reserve deposit.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {emergencyFund.contributions.map(item => {
              const isDeposit = item.type === 'deposit';
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl bg-sunken hover:bg-line/60 border border-line flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isDeposit
                          ? 'bg-positive-tint text-positive'
                          : 'bg-negative-tint text-negative'
                      }`}
                    >
                      {isDeposit ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-ink-1">
                        {item.note || (isDeposit ? 'Safety Reserve Deposit' : 'Emergency Withdrawal')}
                      </p>
                      <p className="text-xs text-ink-3 mt-0.5 flex items-center gap-1.5 font-medium">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{formatDate(item.date)}</span>
                      </p>
                    </div>
                  </div>
                  <Money
                    value={isDeposit ? item.amount : -item.amount}
                    sign="always"
                    tone={isDeposit ? 'positive' : 'negative'}
                    size="md"
                    className="font-extrabold"
                  />
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <EmergencyContributionModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </div>
  );
};
