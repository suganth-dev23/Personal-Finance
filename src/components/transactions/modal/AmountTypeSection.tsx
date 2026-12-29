import React from 'react';
import { Zap } from 'lucide-react';
import { DEFAULT_UPI_PRESETS, QuickLogPresetItem } from '../../../constants/quickLogPresets';
import { MAX_AMOUNT, MIN_AMOUNT } from '../../../utils/validation';
import { Money } from '../../ui/Money';
import { TransactionTab } from './types';

interface AmountTypeSectionProps {
  activeTab: TransactionTab;
  onTabChange: (tab: TransactionTab) => void;
  isEditing: boolean;
  amount: string;
  onAmountChange: (value: string) => void;
  onApplyPreset: (preset: QuickLogPresetItem) => void;
  words: string;
}

export const AmountTypeSection: React.FC<AmountTypeSectionProps> = ({
  activeTab,
  onTabChange,
  isEditing,
  amount,
  onAmountChange,
  onApplyPreset,
  words,
}) => {
  return (
    <>
      {/* Type Toggle: Expense / Income / Transfer */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
          Transaction Type
        </label>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-sunken rounded-xl border border-transparent dark:border-line">
          <button
            type="button"
            onClick={() => onTabChange('expense')}
            className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'expense'
                ? 'bg-surface text-ink-1 shadow-xs border border-line'
                : 'text-ink-2 hover:text-ink-1'
            }`}
          >
            <span className="text-sm font-bold leading-none">−</span>
            <span>Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('income')}
            className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'income'
                ? 'bg-positive-tint text-positive shadow-xs border border-positive/30'
                : 'text-ink-2 hover:text-ink-1'
            }`}
          >
            <span className="text-sm font-bold leading-none">+</span>
            <span>Income</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('transfer')}
            className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'transfer'
                ? 'bg-primary-tint text-primary shadow-xs border border-primary/30'
                : 'text-ink-2 hover:text-ink-1'
            }`}
          >
            <span className="text-sm font-bold leading-none">⇄</span>
            <span>Transfer</span>
          </button>
        </div>
      </div>

      {!isEditing && activeTab === 'expense' && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-ink-3">
              <Zap className="w-3 h-3 text-reward" />
              <span>Quick-Fill UPI Preset</span>
            </span>
            <span className="text-[11px] text-ink-3">1-tap prefill</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEFAULT_UPI_PRESETS.map((preset) => {
              const Icon = preset.icon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(preset)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sunken hover:bg-primary-tint border border-line hover:border-primary/30 text-xs font-medium text-ink-2 hover:text-ink-1 transition-colors cursor-pointer"
                >
                  <Icon className="w-3 h-3 text-primary shrink-0" />
                  <span>{preset.label}</span>
                  <Money
                    value={preset.amount}
                    size="xs"
                    tone="neutral"
                    sign="never"
                    className="font-bold text-ink-1"
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Amount Input */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-ink-3 mb-1.5">
          Amount (INR ₹) *
        </label>
        <div className="relative rounded-xl shadow-sm">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-ink-3 font-bold text-lg">
            ₹
          </div>
          <input
            data-autofocus="true"
            type="number"
            step="0.01"
            min={MIN_AMOUNT}
            max={MAX_AMOUNT}
            inputMode="decimal"
            required
            value={amount}
            onChange={(e) => onAmountChange(e.target.value)}
            placeholder="0.00"
            className="font-numeric tabular-nums w-full rounded-xl border border-line bg-sunken pl-8 pr-4 py-2.5 text-ink-1 font-bold text-lg focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
        {words && (
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium italic">
            {words}
          </p>
        )}
      </div>
    </>
  );
};
