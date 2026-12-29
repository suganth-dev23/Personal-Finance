import React from 'react';
import { CheckCircle2, Circle, Lock, Trash2, Unlock } from 'lucide-react';
import { Contact } from '../../../types/finance';
import { roundMoney } from '../../../utils/validation';
import { SplitRowState } from './types';

interface SplitRowItemProps {
  row: SplitRowState;
  index: number;
  contacts: Contact[];
  autoSplitRemaining: boolean;
  onRowChange: (rowId: string, updates: Partial<SplitRowState>) => void;
  onTogglePin: (rowId: string) => void;
  onRemoveRow: (rowId: string) => void;
  onStartCreatingForRow: (rowId: string) => void;
}

export const SplitRowItem: React.FC<SplitRowItemProps> = ({
  row,
  index,
  contacts,
  autoSplitRemaining,
  onRowChange,
  onTogglePin,
  onRemoveRow,
  onStartCreatingForRow,
}) => {
  return (
    <div
      className={`p-2.5 rounded-xl border transition-colors duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
        row.isPinned
          ? 'bg-surface border-line dark:border-primary/60 shadow-xs'
          : 'bg-surface/80 border-line'
      }`}
    >
      {/* Contact Picker / Unnamed Label */}
      <div className="flex-1 flex items-center gap-2 min-w-0">
        <select
          value={row.contactId || ''}
          onChange={(e) => {
            const val = e.target.value;
            if (val === '__new__') {
              onStartCreatingForRow(row.id);
            } else if (val === '') {
              onRowChange(row.id, {
                contactId: undefined,
                label: row.label || `Person ${index + 1} (unnamed)`,
              });
            } else {
              onRowChange(row.id, { contactId: val });
            }
          }}
          className="flex-1 rounded-xl border border-line bg-sunken px-2.5 py-1.5 text-xs font-bold text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
        >
          <option value="">{row.label || `Person ${index + 1} (unnamed)`}</option>
          {row.contactId && !contacts.some((c) => c.id === row.contactId) && (
            <option key={row.contactId} value={row.contactId}>
              {row.label || 'Contact'}
            </option>
          )}
          {contacts.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__new__">+ Add new contact...</option>
        </select>
      </div>

      {/* Direction Toggle */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            onRowChange(row.id, {
              direction: row.direction === 'they_owe_me' ? 'i_owe_them' : 'they_owe_me',
            })
          }
          className={`px-2 py-1 rounded-xl text-xs font-bold transition-colors ${
            row.direction === 'they_owe_me'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {row.direction === 'they_owe_me' ? 'Owes You' : 'You Owe'}
        </button>
      </div>

      {/* Amount Input with Pin Status */}
      <div className="flex items-center gap-1.5">
        <div className="relative w-24">
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-ink-3 font-bold text-xs">
            ₹
          </span>
          <input
            type="number"
            step="any"
            value={row.rawInput !== undefined ? row.rawInput : row.amount || ''}
            onChange={(e) => {
              const str = e.target.value;
              onRowChange(row.id, {
                rawInput: str,
                amount: parseFloat(str) || 0,
              });
            }}
            onBlur={() => {
              if (row.rawInput !== undefined) {
                onRowChange(row.id, {
                  rawInput: undefined,
                  amount: roundMoney(row.amount || 0),
                });
              }
            }}
            placeholder="0.00"
            className="font-numeric tabular-nums w-full pl-5 pr-2 py-1 rounded-xl border border-line bg-sunken text-xs font-black text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary text-right"
          />
        </div>

        {/* Lock / Pin indicator */}
        {autoSplitRemaining && (
          <button
            type="button"
            onClick={() => onTogglePin(row.id)}
            className={`p-1.5 rounded-xl transition-colors ${
              row.isPinned
                ? 'text-primary bg-sunken dark:bg-sunken/60'
                : 'text-ink-3 hover:text-ink-1'
            }`}
            title={
              row.isPinned
                ? 'Custom amount locked (click to auto-split)'
                : 'Auto-split share (click to lock)'
            }
          >
            {row.isPinned ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
        )}

        {/* Settled Toggle Inline */}
        <button
          type="button"
          onClick={() => onRowChange(row.id, { settled: !row.settled })}
          className={`p-1.5 rounded-xl transition-colors ${
            row.settled
              ? 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/60'
              : 'text-ink-3 hover:text-ink-1'
          }`}
          title={row.settled ? 'Mark as Pending' : 'Mark as Settled'}
        >
          {row.settled ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <Circle className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Remove Row Button */}
        <button
          type="button"
          onClick={() => onRemoveRow(row.id)}
          className="p-1.5 rounded-xl text-ink-3 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
          title="Remove split"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
