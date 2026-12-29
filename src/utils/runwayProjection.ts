import type { Account, RecurringPayment, Transaction } from '../types/finance';

export interface DailyRunwayPoint {
  date: string; // YYYY-MM-DD
  label: string; // e.g. "Jan 15"
  projectedBalance: number;
  isBelowBuffer: boolean;
}

export interface RunwayProjectionResult {
  horizonDays: 30 | 90;
  startingBalance: number;
  avgDailyDiscretionarySpend: number;
  safetyBuffer: number;
  points: DailyRunwayPoint[];
  breachDate: string | null; // exact first YYYY-MM-DD below safetyBuffer
  endingBalance: number;
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return next;
}

function toYMD(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDay(d: Date): string {
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

function parseYMD(ymd: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(ymd)) return null;
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
}

function occursOnDate(payment: RecurringPayment, target: Date): boolean {
  if (!payment.isActive) return false;
  const start = parseYMD(payment.startDate);
  if (!start || target < start) return false;
  if (payment.endDate) {
    const end = parseYMD(payment.endDate);
    if (end && target > end) return false;
  }

  const dom = payment.dayOfMonth ?? start.getDate();
  const lastDayOfTargetMonth = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const effectiveDom = Math.min(dom, lastDayOfTargetMonth);

  switch (payment.frequency) {
    case 'daily':
      return true;
    case 'weekly': {
      const diff = Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return diff >= 0 && diff % 7 === 0;
    }
    case 'bi-weekly': {
      const diff = Math.round((target.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      return diff >= 0 && diff % 14 === 0;
    }
    case 'monthly':
      return target.getDate() === effectiveDom;
    case 'quarterly': {
      const monthDiff =
        (target.getFullYear() - start.getFullYear()) * 12 + (target.getMonth() - start.getMonth());
      return monthDiff >= 0 && monthDiff % 3 === 0 && target.getDate() === effectiveDom;
    }
    case 'semi-annually': {
      const monthDiff =
        (target.getFullYear() - start.getFullYear()) * 12 + (target.getMonth() - start.getMonth());
      return monthDiff >= 0 && monthDiff % 6 === 0 && target.getDate() === effectiveDom;
    }
    case 'yearly':
      return target.getMonth() === start.getMonth() && target.getDate() === effectiveDom;
    default:
      return false;
  }
}

export interface ProjectRunwayInput {
  startingLiquidBalance: number;
  transactions: readonly Transaction[];
  recurringPayments?: readonly RecurringPayment[];
  accounts?: readonly Account[];
  creditCardDuesByAccountId?: Map<string, number>;
  horizonDays?: 30 | 90;
  safetyBuffer?: number;
  startDate?: Date;
}

/**
 * Projects daily liquid account balances for the next 30 or 90 days by combining:
 *  - current liquid balance
 *  - rolling 90-day average daily discretionary spend (excluding transfers & recurring bills)
 *  - scheduled recurring bills & credit card due dates
 */
export function projectDailyCashFlowRunway({
  startingLiquidBalance,
  transactions,
  recurringPayments = [],
  accounts = [],
  creditCardDuesByAccountId,
  horizonDays = 30,
  safetyBuffer = 25000,
  startDate = new Date(),
}: ProjectRunwayInput): RunwayProjectionResult {
  const safeStart = Number.isFinite(startingLiquidBalance) ? startingLiquidBalance : 0;
  const safeBuffer = Number.isFinite(safetyBuffer) && safetyBuffer >= 0 ? safetyBuffer : 0;

  // Rolling 90-day average daily discretionary spend
  const windowStart = addDays(startDate, -90);
  const recurringNames = new Set(
    recurringPayments.filter((p) => p.isActive).map((p) => p.name.toLowerCase().trim())
  );

  let discretionary90d = 0;
  for (const tx of transactions) {
    if (!tx || tx.kind === 'transfer' || tx.type !== 'debit') continue;
    const d = parseYMD(tx.date);
    if (!d || d < windowStart || d > startDate) continue;
    const descLower = (tx.description || '').toLowerCase();
    if (recurringNames.size > 0 && Array.from(recurringNames).some((n) => n && descLower.includes(n))) {
      continue;
    }
    const amt = Number.isFinite(tx.amount) && tx.amount > 0 ? tx.amount : 0;
    discretionary90d += amt;
  }
  const avgDailyDiscretionarySpend = Number((discretionary90d / 90).toFixed(2));

  // Track one-time upcoming credit card due payments in the first cycle
  const paidCards = new Set<string>();
  const cardAccounts = accounts.filter((a) => !a.deletedAt && a.type === 'credit_card' && a.dueDay);

  let running = safeStart;
  let breachDate: string | null = null;
  const points: DailyRunwayPoint[] = [];

  for (let day = 1; day <= horizonDays; day++) {
    const dt = addDays(startDate, day);
    const ymd = toYMD(dt);

    // 1. Discretionary spend
    running -= avgDailyDiscretionarySpend;

    // 2. Scheduled recurring bills
    for (const rec of recurringPayments) {
      if (occursOnDate(rec, dt) && Number.isFinite(rec.amount) && rec.amount > 0) {
        running -= rec.amount;
      }
    }

    // 3. Upcoming credit card due date payment (single payoff per card)
    const lastDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    for (const card of cardAccounts) {
      if (paidCards.has(card.id) || !card.dueDay) continue;
      const effectiveDue = Math.min(card.dueDay, lastDay);
      if (dt.getDate() === effectiveDue) {
        const due = creditCardDuesByAccountId?.get(card.id) ?? 0;
        if (due > 0) {
          running -= due;
          paidCards.add(card.id);
        }
      }
    }

    const rounded = Number(running.toFixed(2));
    const isBelowBuffer = rounded < safeBuffer;
    if (isBelowBuffer && breachDate === null) {
      breachDate = ymd;
    }

    points.push({
      date: ymd,
      label: formatShortDay(dt),
      projectedBalance: rounded,
      isBelowBuffer,
    });
  }

  return {
    horizonDays,
    startingBalance: safeStart,
    avgDailyDiscretionarySpend,
    safetyBuffer: safeBuffer,
    points,
    breachDate,
    endingBalance: points[points.length - 1]?.projectedBalance ?? safeStart,
  };
}
