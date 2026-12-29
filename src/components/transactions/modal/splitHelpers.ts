import { SplitEntry, Transaction } from '../../../types/finance';
import { roundCurrency, splitAmountEqually } from '../../../utils/currency';
import { generateId } from '../../../utils/id';
import { isValidAmount, roundMoney } from '../../../utils/validation';
import { ValidationError } from './formHelpers';
import { SplitRowState } from './types';

export function getInitialSplitRows(
  initialTransaction?: Transaction | null,
  initialContactId?: string
): SplitRowState[] {
  if (initialTransaction?.splitWith && initialTransaction.splitWith.length > 0) {
    return initialTransaction.splitWith.map((s) => ({
      id: s.id || generateId('split'),
      contactId: s.contactId,
      label: s.label,
      amount: s.amount,
      direction: s.direction,
      settled: Boolean(s.settled),
      settledAmount: s.settledAmount,
      linkedTransactionId: s.linkedTransactionId,
      isPinned: true,
    }));
  }
  if (initialContactId) {
    return [
      {
        id: generateId('split'),
        contactId: initialContactId,
        amount: 0,
        direction: 'they_owe_me',
        settled: false,
        isPinned: false,
      },
    ];
  }
  return [];
}

export function computeAutoSplits(
  rows: SplitRowState[],
  totalAmount: number,
  isAuto: boolean
): SplitRowState[] {
  if (!isAuto || rows.length === 0) return rows;

  const pinnedSum = roundCurrency(
    rows.filter((r) => r.isPinned).reduce((sum, r) => sum + (r.amount || 0), 0)
  );

  const leftover = Math.max(0, roundCurrency(totalAmount - pinnedSum));
  const unpinnedRows = rows.filter((r) => !r.isPinned);

  if (unpinnedRows.length === 0) return rows;

  // Total shares = unpinned rows + your share (1)
  const shares = unpinnedRows.length + 1;
  const distributions = splitAmountEqually(leftover, shares);

  let unpinnedIdx = 0;
  return rows.map((r) => {
    if (!r.isPinned) {
      const alloc = distributions[unpinnedIdx] ?? 0;
      unpinnedIdx++;
      return { ...r, amount: alloc };
    }
    return r;
  });
}

export function validateAndBuildSplitPayload(
  splitRows: SplitRowState[],
  finalAmount: number
): { error: ValidationError } | { payload: SplitEntry[] } {
  if (splitRows.length === 0) {
    return {
      error: {
        title: 'Split Incomplete',
        message:
          'Please add at least one person to split this transaction with, or disable the split option.',
      },
    };
  }

  // Validate sum of splits (with 0.01 float tolerance)
  const totalSplitSum = splitRows.reduce((sum, r) => {
    const val = typeof r.amount === 'number' ? r.amount : parseFloat(String(r.amount)) || 0;
    return sum + (isNaN(val) ? 0 : val);
  }, 0);

  if (totalSplitSum > finalAmount + 0.01) {
    return {
      error: {
        title: 'Split Exceeds Total',
        message: `Total split amounts (₹${totalSplitSum.toFixed(2)}) cannot exceed the transaction amount (₹${finalAmount.toFixed(2)}).`,
      },
    };
  }

  // Check for any split row with invalid or zero amount
  for (const row of splitRows) {
    const rowAmt = typeof row.amount === 'number' ? row.amount : parseFloat(String(row.amount)) || 0;
    if (isNaN(rowAmt) || !isValidAmount(rowAmt)) {
      return {
        error: {
          title: 'Invalid Split Share',
          message: 'Each split participant must have a valid owed amount greater than ₹0.',
        },
      };
    }
  }

  const payload: SplitEntry[] = splitRows.map((r) => {
    const val = typeof r.amount === 'number' ? r.amount : parseFloat(String(r.amount)) || 0;
    return {
      id: r.id,
      contactId: r.contactId ? String(r.contactId).trim() : undefined,
      label: r.label || (!r.contactId ? 'Unnamed Person' : undefined),
      amount: roundMoney(val),
      direction: r.direction,
      settled: Boolean(r.settled),
      settledAmount: r.settledAmount,
      linkedTransactionId: r.linkedTransactionId,
    };
  });

  return { payload };
}
