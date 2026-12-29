import React from 'react';
import { Zap } from 'lucide-react';
import { DEFAULT_UPI_PRESETS, QuickLogPresetItem } from '../../../constants/quickLogPresets';
import { MAX_AMOUNT, MIN_AMOUNT } from '../../../utils/validation';
import { Money } from '../../ui/Money';
import { SegmentedPill, type SegmentedPillOption } from '../../ui/SegmentedPill';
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

const TX_TYPE_OPTIONS: SegmentedPillOption<TransactionTab>[] = [
  { value: 'expense', label: '− Expense' },
  { value: 'income', label: '+ Income' },
  { value: 'transfer', label: '⇄ Transfer' },
];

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
    <div className="space-y-4">
      {/* Prominent Type SegmentedPill */}
      <SegmentedPill
        options={TX_TYPE_OPTIONS}
        value={activeTab}
        onChange={onTabChange}
        layoutId="tx-modal-type-pill"
        size="md"
        className="w-full grid grid-cols-3"
        ariaLabel="Transaction type"
      />

      {/* Prominent Amount Input at Top */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-ink-3 mb-1.5">
          Amount (INR ₹) *
        </label>
        <div className="relative rounded-2xl">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-ink-3 font-bold text-2xl">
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
            className="font-numeric tabular-nums w-full rounded-2xl border border-line bg-sunken pl-10 pr-4 py-3.5 text-ink-1 font-extrabold text-3xl tracking-tight focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
        </div>
        {words && (
          <p className="mt-1.5 text-xs text-positive font-medium italic">
            {words}
          </p>
        )}
      </div>

      {!isEditing && activeTab === 'expense' && (
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-3">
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
    </div>
  );
};
