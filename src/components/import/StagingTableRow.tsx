import React from 'react';
import { CheckSquare, Square, AlertTriangle, Trash2 } from 'lucide-react';
import { Category, PaymentMethod, StagedTransaction, TransactionType } from '../../types/finance';
import { roundCurrency } from '../../utils/currency';

const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Other',
];

export interface StagingTableRowProps {
  row: StagedTransaction;
  categories: Category[];
  onToggleSelect: (tempId: string) => void;
  onUpdateRow: (tempId: string, updated: Partial<StagedTransaction>) => void;
  onRemoveRow: (tempId: string) => void;
}

export const StagingTableRow: React.FC<StagingTableRowProps> = React.memo(
  function StagingTableRow({ row, categories, onToggleSelect, onUpdateRow, onRemoveRow }) {
    return (
      <tr
        className={`hover:bg-sunken/80 transition-colors ${
          row.isDuplicate ? 'bg-sunken/30 dark:bg-sunken/20' : ''
        }`}
      >
        <td className="py-3 px-3 text-center">
          <button
            type="button"
            onClick={() => onToggleSelect(row.tempId)}
            className="text-ink-3 hover:text-slate-600 dark:hover:text-slate-200"
            aria-label={row.selected ? 'Deselect row' : 'Select row'}
          >
            {row.selected ? (
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Square className="w-4 h-4" />
            )}
          </button>
        </td>

        <td className="py-3 px-3 whitespace-nowrap">
          <input
            type="date"
            value={row.date}
            onChange={(e) => onUpdateRow(row.tempId, { date: e.target.value })}
            className="py-1 px-2 bg-sunken border border-line rounded-lg text-xs text-ink-1 font-numeric focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </td>

        <td className="py-3 px-3 min-w-[200px]">
          <div className="space-y-1">
            <input
              type="text"
              value={row.description}
              onChange={(e) => onUpdateRow(row.tempId, { description: e.target.value })}
              className="w-full py-1 px-2 bg-sunken border border-line rounded-lg text-xs font-semibold text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            {row.isDuplicate && (
              <p className="text-xs text-ink-3 font-medium flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                <span>{row.duplicateReason}</span>
              </p>
            )}
          </div>
        </td>

        <td className="py-3 px-3 whitespace-nowrap">
          <select
            value={row.type}
            onChange={(e) => onUpdateRow(row.tempId, { type: e.target.value as TransactionType })}
            className={`py-1 px-2 rounded-lg text-xs font-bold border transition-colors ${
              row.type === 'credit'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60'
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60'
            }`}
          >
            <option value="debit">Debit (Expense)</option>
            <option value="credit">Credit (Income)</option>
          </select>
        </td>

        <td className="py-3 px-3 whitespace-nowrap">
          <select
            value={row.category}
            onChange={(e) => onUpdateRow(row.tempId, { category: e.target.value })}
            className="py-1 px-2 bg-sunken border border-line rounded-lg text-xs font-medium text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {row.category && !categories.some((c) => c.name === row.category) && (
              <option value={row.category}>{row.category}</option>
            )}
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </td>

        <td className="py-3 px-3 whitespace-nowrap">
          <select
            value={row.paymentMethod}
            onChange={(e) => onUpdateRow(row.tempId, { paymentMethod: e.target.value as PaymentMethod })}
            className="py-1 px-2 bg-sunken border border-line rounded-lg text-xs text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </td>

        <td className="py-3 px-3 text-right whitespace-nowrap">
          <input
            type="number"
            step="any"
            min="0.01"
            value={row.amount}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!isNaN(val) && val > 0) {
                onUpdateRow(row.tempId, { amount: val });
              }
            }}
            onBlur={(e) => {
              const val = parseFloat(e.target.value);
              if (isNaN(val) || val <= 0) {
                onUpdateRow(row.tempId, { amount: row.amount > 0 ? roundCurrency(row.amount) : 1 });
              } else {
                onUpdateRow(row.tempId, { amount: roundCurrency(val) });
              }
            }}
            className="font-numeric tabular-nums w-24 py-1 px-2 text-right font-bold bg-sunken border border-line rounded-lg text-xs text-ink-1 focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </td>

        <td className="py-3 px-3 text-center whitespace-nowrap">
          <button
            type="button"
            onClick={() => onRemoveRow(row.tempId)}
            className="p-1 rounded-lg text-ink-3 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
            title="Exclude Row"
            aria-label="Exclude Row"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </td>
      </tr>
    );
  }
);
