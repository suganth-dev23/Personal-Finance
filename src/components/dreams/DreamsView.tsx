import React, { useState, useMemo } from 'react';
import {
  Plus,
  Target,
  Edit3,
  Trash2,
  Clock,
  Zap,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useGoalsTotals } from '../../store/hooks';
import { DreamGoal } from '../../types/finance';
import { formatDate, calculateMonthsDiff, getTodayString } from '../../utils/date';
import { IconRenderer } from '../common/IconRenderer';
import { AnimatedCurrency } from '../ui/AnimatedCurrency';
import { EmptyState } from '../ui/EmptyState';
import { DreamModal } from './DreamModal';
import { DreamContributionModal } from './DreamContributionModal';
import { Button, Card, Money, Stat, Progress, StaggerGrid, StaggerItem } from '../ui';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../context/ToastContext';

export const DreamsView: React.FC = () => {
  const { dreams, deleteDream } = useFinanceStore(
    useShallow((s) => ({
      dreams: s.dreams,
      deleteDream: s.deleteDream,
    }))
  );
  const { totalGoalsTarget, totalGoalsSaved } = useGoalsTotals();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDream, setSelectedDream] = useState<DreamGoal | null>(null);

  const [isContributionOpen, setIsContributionOpen] = useState(false);
  const [targetContributionDream, setTargetContributionDream] = useState<DreamGoal | null>(null);
  const { showToast } = useToast();
  const [dreamToDelete, setDreamToDelete] = useState<DreamGoal | null>(null);

  const cappedGoalsSaved = useMemo(() => {
    return dreams.reduce((acc, d) => acc + Math.min(Math.max(0, d.currentSaved || 0), d.targetAmount || 0), 0);
  }, [dreams]);

  const safeTotalGoalsTarget = Number.isFinite(totalGoalsTarget) && totalGoalsTarget > 0 ? totalGoalsTarget : 0;
  const safeTotalGoalsSaved = Number.isFinite(totalGoalsSaved) && totalGoalsSaved > 0 ? totalGoalsSaved : 0;
  const rawOverallPercent = safeTotalGoalsTarget > 0 ? Math.round((cappedGoalsSaved / safeTotalGoalsTarget) * 100) : 0;
  const overallPercent = Number.isFinite(rawOverallPercent) ? Math.min(100, Math.max(0, rawOverallPercent)) : 0;
  const completedGoalsCount = dreams.filter(d => (d.targetAmount || 0) > 0 && (d.currentSaved || 0) >= d.targetAmount).length;

  const handleEdit = (dream: DreamGoal) => {
    setSelectedDream(dream);
    setIsModalOpen(true);
  };

  const handleOpenAdd = () => {
    setSelectedDream(null);
    setIsModalOpen(true);
  };

  const handleOpenContribution = (dream: DreamGoal) => {
    setTargetContributionDream(dream);
    setIsContributionOpen(true);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Hero Overview */}
      <Card variant="hero" padding="none" className="p-4 sm:p-8 rounded-2xl">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <Progress
              type="ring"
              value={cappedGoalsSaved}
              max={safeTotalGoalsTarget > 0 ? safeTotalGoalsTarget : 1}
              tone={cappedGoalsSaved >= safeTotalGoalsTarget && safeTotalGoalsTarget > 0 ? 'reward' : 'primary'}
              size="lg"
              className="hidden sm:inline-flex"
            />
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <Target className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                  MILESTONE GOALS &amp; DREAMS
                </span>
              </div>
              <p className="text-xs text-ink-3 mb-1">Total Accumulated Goal Savings</p>
              <div className="flex items-baseline gap-3">
                <h2 className="text-3xl sm:text-4xl font-black font-numeric tracking-tight text-ink-1">
                  <AnimatedCurrency value={safeTotalGoalsSaved} />
                </h2>
                <span className="text-sm font-semibold text-positive">{overallPercent}% reached</span>
              </div>
              <p className="mt-2 text-xs text-ink-3 flex items-center gap-1 flex-wrap">
                <span>Target across all goals:</span>
                <Money value={safeTotalGoalsTarget} size="xs" />
                <span>• {completedGoalsCount} of {dreams.length} completed</span>
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Plus className="h-4 w-4 stroke-[2.5]" />}
            onClick={handleOpenAdd}
          >
            New Milestone
          </Button>
        </div>

        {/* Global Progress Track */}
        <div className="mt-6 pt-5 border-t border-line">
          <div className="flex justify-between items-center text-xs text-ink-3 mb-2 font-medium">
            <span className="font-numeric">Overall Progress: {overallPercent}%</span>
            <span className="font-numeric flex items-center gap-1">
              <span>Target:</span>
              <Money value={safeTotalGoalsTarget} size="xs" />
            </span>
          </div>
          <Progress
            value={cappedGoalsSaved}
            max={safeTotalGoalsTarget > 0 ? safeTotalGoalsTarget : 1}
            tone={cappedGoalsSaved >= safeTotalGoalsTarget && safeTotalGoalsTarget > 0 ? 'reward' : 'primary'}
            size="md"
            showMilestones
          />
        </div>

        {/* 4-column summary strip */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-line">
          <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
            <Stat label="Total Target" value={totalGoalsTarget} moneyProps={{ compact: true }} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
            <Stat label="Total Saved" value={totalGoalsSaved} moneyProps={{ compact: true, tone: 'positive' }} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
            <Stat label="Active Dreams" value={`${dreams.length} goals`} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl h-full">
            <Stat
              label="Success Rate"
              value={dreams.length > 0 ? `${Math.round((completedGoalsCount / dreams.length) * 100)}%` : '0%'}
            />
          </Card>
        </div>
      </Card>

      {/* Section Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-ink-1 tracking-tight">Active Milestone Goals</h3>
          <p className="text-xs text-ink-3">Target savings, vacations, vehicle purchases, and life dreams</p>
        </div>
        <span className="text-xs font-semibold text-ink-3">{dreams.length} goals</span>
      </div>

      {/* Goals Grid */}
      {dreams.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No active goals yet"
          description="Add a dream like a vacation, gadget, vehicle, or down payment to build an automatic monthly savings plan."
          actionLabel="Create Your First Goal"
          onAction={handleOpenAdd}
        />
      ) : (
        <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {dreams.map((dream, idx) => {
            const safeTarget = Number.isFinite(dream.targetAmount) && dream.targetAmount > 0 ? dream.targetAmount : 0;
            const safeSaved = Number.isFinite(dream.currentSaved) && dream.currentSaved > 0 ? dream.currentSaved : 0;
            const rawPercent = safeTarget > 0 ? Math.round((safeSaved / safeTarget) * 100) : 0;
            const percent = Number.isFinite(rawPercent) ? Math.max(0, rawPercent) : 0;
            const remaining = Math.max(0, safeTarget - safeSaved);
            const isCompleted = safeTarget > 0 && safeSaved >= safeTarget;
            const isOverAchieved = safeTarget > 0 && safeSaved > safeTarget;

            let monthsLeft: number | null = null;
            let suggestedMonthly = 0;
            if (dream.targetDate && !isCompleted) {
              const today = getTodayString();
              monthsLeft = calculateMonthsDiff(today, dream.targetDate);
              suggestedMonthly = monthsLeft > 0 ? Math.ceil(remaining / monthsLeft) : remaining;
            }

            const themeColor = dream.color || 'var(--positive)';

            return (
              <StaggerItem key={dream.id} index={idx}>
                <Card
                  variant="surface"
                  interactive
                  padding="none"
                  className={`group rounded-2xl p-6 flex flex-col justify-between h-full relative overflow-hidden ${
                    isCompleted
                      ? 'border-reward/40 ring-1 ring-reward/25'
                      : 'border-line hover:border-primary/40'
                  }`}
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-1"
                    style={{ backgroundColor: themeColor }}
                  />

                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: `${themeColor}1F`,
                            color: themeColor,
                          }}
                        >
                          <IconRenderer name={dream.icon || 'Target'} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-ink-1 text-base leading-tight truncate">
                            {dream.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-xs text-ink-3 font-medium truncate">{dream.category}</span>
                            {dream.priority === 'high' && (
                              <span className="text-[11px] uppercase font-extrabold px-1.5 py-0.5 rounded-full bg-warning-tint text-warning border border-warning/20">
                                High
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEdit(dream)}
                          className="press flex h-8 w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:bg-sunken hover:text-ink-1 transition-colors cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDreamToDelete(dream)}
                          className="press flex h-8 w-8 items-center justify-center rounded-xl border border-line text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors cursor-pointer"
                          title="Delete Goal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Ring Gauge + Saved / Target */}
                    <div className="mt-5 flex items-center gap-4">
                      <Progress
                        type="ring"
                        value={Math.min(safeSaved, safeTarget)}
                        max={safeTarget > 0 ? safeTarget : 1}
                        tone={isCompleted ? 'reward' : 'primary'}
                        size="md"
                      />
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-3">Saved / Target</span>
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <Money value={safeSaved} size="lg" className="font-extrabold" />
                          <span className="text-xs text-ink-3">
                            / <Money value={safeTarget} size="xs" tone="neutral" />
                          </span>
                        </div>
                        <p className={`text-xs font-semibold ${isCompleted ? 'text-positive' : 'text-ink-3'}`}>
                          {isOverAchieved ? (
                            `Accomplished (+${percent - 100}% extra)`
                          ) : isCompleted ? (
                            'Accomplished!'
                          ) : (
                            <span className="inline-flex items-center gap-1 font-numeric">
                              <Money value={remaining} size="xs" />
                              <span>left</span>
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Deadline & Suggested Monthly Savings */}
                    {dream.targetDate && !isCompleted && monthsLeft !== null && (
                      <Card variant="sunken" padding="none" className="mt-4 p-3.5 rounded-2xl text-xs space-y-1.5">
                        <div className="flex items-center justify-between text-ink-3">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Target: {formatDate(dream.targetDate)}</span>
                          </span>
                          <span className="font-semibold text-ink-2">{monthsLeft} mo. left</span>
                        </div>
                        <div className="flex items-center justify-between font-bold pt-1.5 border-t border-line">
                          <span className="text-positive flex items-center gap-1">
                            <Zap className="w-3 h-3" /> Monthly Target:
                          </span>
                          <span className="inline-flex items-center gap-1 text-ink-1 font-numeric">
                            <Money value={suggestedMonthly} size="xs" />
                            <span>/ mo</span>
                          </span>
                        </div>
                      </Card>
                    )}
                  </div>

                  {/* Bottom Action */}
                  <div className="mt-5 pt-4 border-t border-line flex items-center justify-between">
                    <span className="text-xs text-ink-3 font-medium">
                      {dream.contributions?.length || 0} contributions
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => handleOpenContribution(dream)}
                    >
                      Log Savings
                    </Button>
                  </div>
                </Card>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}

      <DreamModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialDream={selectedDream}
      />

      <DreamContributionModal
        isOpen={isContributionOpen}
        onClose={() => setIsContributionOpen(false)}
        dream={targetContributionDream}
      />

      <ConfirmDialog
        isOpen={Boolean(dreamToDelete)}
        title="Delete Goal"
        message={dreamToDelete ? `Are you sure you want to delete goal "${dreamToDelete.name}"?` : ''}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (dreamToDelete) {
            deleteDream(dreamToDelete.id);
            showToast('info', 'Goal Removed', `Goal "${dreamToDelete.name}" was removed.`);
            setDreamToDelete(null);
          }
        }}
        onCancel={() => setDreamToDelete(null)}
      />
    </div>
  );
};
