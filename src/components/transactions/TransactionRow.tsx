import React, { useRef, useState } from 'react';
import { m, useMotionValue, animate } from 'framer-motion';
import {
  CheckSquare,
  Square,
  Edit2,
  Trash2,
} from 'lucide-react';
import { Transaction, Category, Contact, SplitEntry } from '../../types/finance';
import { formatDate, todayLocal } from '../../utils/date';
import { formatINR } from '../../utils/currency';
import { IconRenderer } from '../common/IconRenderer';
import { Money } from '../ui/Money';
import { SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface TransactionRowProps {
  tx: Transaction;
  catInfo?: Category;
  contactMap?: Map<string, Contact>;
  isSelected: boolean;
  isHighlighted: boolean;
  isDeleting: boolean;
  onToggleSelect: (id: string) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string, description: string) => void;
  style?: React.CSSProperties;
}

export interface SplitDetailsBadgeProps {
  splits: SplitEntry[];
  contactMap?: Map<string, Contact>;
}

export const SplitDetailsBadge: React.FC<SplitDetailsBadgeProps> = React.memo(function SplitDetailsBadge({
  splits,
  contactMap,
}: SplitDetailsBadgeProps) {
  if (!splits || splits.length === 0) return null;

  if (splits.length === 1) {
    const split = splits[0];
    const personName = split.contactId
      ? contactMap?.get(split.contactId)?.name || 'Contact'
      : split.label || 'Unnamed Person';
    const isSettled = split.settled;
    const isTheyOweMe = split.direction === 'they_owe_me';

    return (
      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
        <span
          className={`inline-flex items-center px-1.5 py-0.5 rounded-lg text-xs font-medium font-numeric ${
            isSettled
              ? 'bg-sunken text-ink-3 line-through'
              : isTheyOweMe
              ? 'bg-positive-tint text-positive'
              : 'bg-negative-tint text-negative'
          }`}
        >
          Split with {personName} · <Money value={split.amount} size="xs" className="inline text-inherit font-medium" /> {split.settled ? '(Settled)' : isTheyOweMe ? 'owed' : 'you owe'}
        </span>
      </div>
    );
  }

  const totalSplit = splits.reduce((sum, s) => sum + s.amount, 0);
  const isSettled = splits.every(s => s.settled);
  const allTheyOweMe = splits.every(s => s.direction === 'they_owe_me');
  const allIOweThem = splits.every(s => s.direction === 'i_owe_them');
  const tooltip = splits
    .map(
      s =>
        `${
          s.contactId
            ? contactMap?.get(s.contactId)?.name || 'Contact'
            : s.label || 'Unnamed'
        }: ${formatINR(s.amount)} (${s.direction === 'they_owe_me' ? 'owed' : 'you owe'})`
    )
    .join(' • ');

  const labelSuffix = isSettled
    ? '(Settled)'
    : allTheyOweMe
    ? 'owed'
    : allIOweThem
    ? 'you owe'
    : 'split';

  const badgeColor = isSettled
    ? 'bg-sunken text-ink-3 line-through'
    : allIOweThem
    ? 'bg-negative-tint text-negative'
    : 'bg-positive-tint text-positive';

  return (
    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
      <span
        title={tooltip}
        className={`inline-flex items-center px-1.5 py-0.5 rounded-lg text-xs font-medium font-numeric ${badgeColor}`}
      >
        Split with {splits.length} people · <Money value={totalSplit} size="xs" className="inline text-inherit font-medium" /> {labelSuffix}
      </span>
    </div>
  );
});
SplitDetailsBadge.displayName = 'SplitDetailsBadge';

/**
 * Desktop table row component for a single transaction.
 * Memoized with React.memo to preserve virtualized scroll throughput.
 */
export const TransactionTableRow: React.FC<TransactionRowProps> = React.memo(function TransactionTableRow({
  tx,
  catInfo,
  contactMap,
  isSelected,
  isHighlighted,
  isDeleting,
  onToggleSelect,
  onEdit,
  onDelete,
  style,
}: TransactionRowProps) {
  const isCredit = tx.type === 'credit';
  const catColor = catInfo?.color || 'var(--ink-3)';

  return (
    <tr
      style={style}
      className={`hover:bg-sunken/70 transition-colors duration-150 ${
        isDeleting
          ? 'opacity-0 -translate-x-4 pointer-events-none'
          : isHighlighted
          ? 'ring-2 ring-primary/50 bg-primary-tint/50'
          : isSelected
          ? 'bg-primary-tint/35'
          : ''
      }`}
    >
      <td className="py-3.5 px-4 text-center">
        <button
          type="button"
          onClick={() => onToggleSelect(tx.id)}
          className="text-ink-3 hover:text-ink-1 cursor-pointer"
          aria-label={isSelected ? `Deselect transaction ${tx.description}` : `Select transaction ${tx.description}`}
        >
          {isSelected ? (
            <CheckSquare className="w-4 h-4 text-primary" />
          ) : (
            <Square className="w-4 h-4" />
          )}
        </button>
      </td>

      {/* Date */}
      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-ink-3 font-medium font-numeric">
        <div>{formatDate(tx.date)}</div>
        {tx.date > todayLocal() && (
          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded text-[10px] font-semibold bg-warning-tint text-warning">
            Scheduled
          </span>
        )}
      </td>

      {/* Description */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{
              backgroundColor: catInfo?.color ? `${catInfo.color}1A` : 'var(--sunken)',
              color: catColor,
            }}
          >
            <IconRenderer name={catInfo?.icon || 'Tag'} className="w-4 h-4" />
          </div>
          <div>
            <p className="font-semibold text-ink-1 leading-tight">
              {tx.description}
            </p>
            {tx.referenceId && (
              <p className="text-xs text-ink-3 font-numeric mt-0.5">
                Ref: {tx.referenceId}
              </p>
            )}
            {Array.isArray(tx.splitWith) && tx.splitWith.length > 0 && (
              <SplitDetailsBadge splits={tx.splitWith} contactMap={contactMap} />
            )}
          </div>
        </div>
      </td>

      {/* Person */}
      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-ink-2 font-medium">
        {tx.person ? (
          <span className="font-medium text-ink-2">{tx.person}</span>
        ) : (
          <span className="text-ink-3">—</span>
        )}
      </td>

      {/* Category 10% tint pill */}
      <td className="py-3.5 px-4 whitespace-nowrap">
        <span
          className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold"
          style={{
            backgroundColor: catInfo?.color ? `${catInfo.color}1A` : 'var(--sunken)',
            color: catColor,
          }}
        >
          {tx.category}
        </span>
      </td>

      {/* Payment Method */}
      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-ink-2 font-medium">
        <span className="px-2 py-0.5 rounded-lg bg-sunken text-ink-2 font-medium">
          {tx.paymentMethod}
        </span>
      </td>

      {/* Amount */}
      <td className="py-3.5 px-4 whitespace-nowrap text-right font-bold">
        <Money
          value={tx.amount}
          tone={isCredit ? 'income' : 'expense'}
          size="sm"
        />
      </td>

      {/* Actions */}
      <td className="py-3.5 px-4 whitespace-nowrap text-center">
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            onClick={() => onEdit(tx)}
            className="p-1.5 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
            title="Edit transaction"
            aria-label={`Edit ${tx.description}`}
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(tx.id, tx.description)}
            className="p-1.5 rounded-xl text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors press cursor-pointer"
            title="Delete transaction"
            aria-label={`Delete ${tx.description}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  );
});
TransactionTableRow.displayName = 'TransactionTableRow';

const SWIPE_REVEAL_PX = -104;

/**
 * Mobile card row component with native pointer-event swipe-left-to-reveal Edit/Delete actions.
 * Memoized with React.memo to preserve virtualized scroll throughput.
 */
export const TransactionCardRow: React.FC<TransactionRowProps> = React.memo(function TransactionCardRow({
  tx,
  catInfo,
  contactMap,
  isSelected,
  isHighlighted,
  isDeleting,
  onToggleSelect,
  onEdit,
  onDelete,
  style,
}: TransactionRowProps) {
  const isCredit = tx.type === 'credit';
  const catColor = catInfo?.color || 'var(--ink-3)';
  const reduced = useReducedMotion();

  const x = useMotionValue(0);
  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const startOffsetRef = useRef(0);
  const gestureStateRef = useRef<'idle' | 'horizontal' | 'vertical'>('idle');
  const activePointerIdRef = useRef<number | null>(null);
  const [isSwipedOpen, setIsSwipedOpen] = useState(false);

  const snapTo = (target: number) => {
    setIsSwipedOpen(target < 0);
    animate(x, target, reduced ? { duration: 0 } : SPRING_FLUID);
  };

  const releaseCapture = (el: HTMLDivElement) => {
    const pid = activePointerIdRef.current;
    if (pid !== null && el.hasPointerCapture?.(pid)) {
      el.releasePointerCapture(pid);
    }
    activePointerIdRef.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    startOffsetRef.current = x.get();
    gestureStateRef.current = 'idle';
    activePointerIdRef.current = e.pointerId;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null || startYRef.current === null) return;
    if (gestureStateRef.current === 'vertical') return;

    const dx = e.clientX - startXRef.current;
    const dy = e.clientY - startYRef.current;

    if (gestureStateRef.current === 'idle') {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        gestureStateRef.current = 'horizontal';
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } else {
        gestureStateRef.current = 'vertical';
        return;
      }
    }

    const next = Math.max(SWIPE_REVEAL_PX - 18, Math.min(12, startOffsetRef.current + dx));
    x.set(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const wasHorizontal = gestureStateRef.current === 'horizontal';
    startXRef.current = null;
    startYRef.current = null;
    gestureStateRef.current = 'idle';
    releaseCapture(e.currentTarget);

    if (!wasHorizontal) return;
    if (x.get() < SWIPE_REVEAL_PX / 2) {
      snapTo(SWIPE_REVEAL_PX);
    } else {
      snapTo(0);
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (startXRef.current === null) return;
    const settleTarget = startOffsetRef.current < SWIPE_REVEAL_PX / 2 ? SWIPE_REVEAL_PX : 0;
    startXRef.current = null;
    startYRef.current = null;
    gestureStateRef.current = 'idle';
    releaseCapture(e.currentTarget);
    snapTo(settleTarget);
  };

  return (
    <div
      role="row"
      style={style}
      className={`relative overflow-hidden transition-[transform,opacity] duration-200 ${
        isDeleting ? 'opacity-0 -translate-x-4 max-h-0' : ''
      }`}
    >
      {/* Revealed Swipe Action Rail */}
      <div
        aria-hidden={!isSwipedOpen}
        className="absolute inset-y-0 right-0 w-[104px] flex items-stretch"
      >
        <button
          type="button"
          onClick={() => {
            snapTo(0);
            onEdit(tx);
          }}
          aria-label={`Edit ${tx.description}`}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 bg-primary-tint text-primary text-[11px] font-bold"
        >
          <Edit2 className="w-4 h-4" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => {
            snapTo(0);
            onDelete(tx.id, tx.description);
          }}
          aria-label={`Delete ${tx.description}`}
          className="flex-1 flex flex-col items-center justify-center gap-0.5 bg-negative-tint text-negative text-[11px] font-bold"
        >
          <Trash2 className="w-4 h-4" />
          <span>Del</span>
        </button>
      </div>

      {/* Foreground Swipeable Surface */}
      <m.div
        style={{ x }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={`relative bg-surface p-4 flex items-center justify-between gap-3 transition-colors duration-150 touch-pan-y will-change-transform ${
          isHighlighted
            ? 'ring-2 ring-primary/50 bg-primary-tint/50 rounded-2xl'
            : isSelected
            ? 'bg-primary-tint/35'
            : ''
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onToggleSelect(tx.id)}
            className="text-ink-3 hover:text-ink-1 shrink-0"
            aria-label={isSelected ? `Deselect transaction ${tx.description}` : `Select transaction ${tx.description}`}
          >
            {isSelected ? (
              <CheckSquare className="w-4 h-4 text-primary" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>

          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: catInfo?.color ? `${catInfo.color}1A` : 'var(--sunken)',
              color: catColor,
            }}
          >
            <IconRenderer name={catInfo?.icon || 'Tag'} className="w-5 h-5" />
          </div>

          <div className="min-w-0">
            <p className="font-bold text-sm text-ink-1 truncate">
              {tx.description}
            </p>
            <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
              <span
                className="px-2 py-0.2 rounded-full text-xs font-bold"
                style={{
                  backgroundColor: catInfo?.color ? `${catInfo.color}1A` : 'var(--sunken)',
                  color: catColor,
                }}
              >
                {tx.category}
              </span>
              {tx.person && (
                <span className="px-1.5 py-0.2 rounded-lg bg-sunken border border-line text-xs text-ink-2 font-medium">
                  {tx.person}
                </span>
              )}
              <span className="text-xs text-ink-3 font-numeric flex items-center gap-1">
                {formatDate(tx.date)}
                {tx.date > todayLocal() && (
                  <span className="px-1 py-0.2 rounded text-[10px] font-semibold bg-warning-tint text-warning">
                    Scheduled
                  </span>
                )}
              </span>
            </div>
            {Array.isArray(tx.splitWith) && tx.splitWith.length > 0 && (
              <SplitDetailsBadge splits={tx.splitWith} contactMap={contactMap} />
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <Money
            value={tx.amount}
            tone={isCredit ? 'income' : 'expense'}
            size="sm"
          />
          <div className="flex items-center justify-end gap-1 mt-1">
            <button
              type="button"
              onClick={() => onEdit(tx)}
              className="p-1 rounded-xl text-ink-3 hover:text-ink-1"
              title="Edit"
              aria-label={`Edit ${tx.description}`}
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(tx.id, tx.description)}
              className="p-1 rounded-xl text-ink-3 hover:text-negative press"
              title="Delete"
              aria-label={`Delete ${tx.description}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </m.div>
    </div>
  );
});
TransactionCardRow.displayName = 'TransactionCardRow';
