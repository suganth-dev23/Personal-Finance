import React from 'react';
import {
  Activity,
  CheckCircle,
  Eye,
  EyeOff,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useToast } from '../../../context/ToastContext';
import { useFinanceStore } from '../../../store/useFinanceStore';
import type { MotionPreference } from '../../../store/types';

const MOTION_OPTIONS: ReadonlyArray<{
  value: MotionPreference;
  badge: string;
  title: string;
  description: string;
}> = [
  {
    value: 'system',
    badge: 'Auto',
    title: 'System Default',
    description:
      'Synchronizes automatically with your device operating system accessibility settings.',
  },
  {
    value: 'standard',
    badge: 'Rich',
    title: 'Standard Motion',
    description:
      'Fluid count-ups, staggered list entries, celebration confetti, and smooth card lifts.',
  },
  {
    value: 'reduced',
    badge: 'Minimal',
    title: 'Reduced Motion',
    description:
      'Instant view transitions, static chart renders, zero looped animations for calm focus.',
  },
];

export const AppearanceSection: React.FC = () => {
  const { showToast } = useToast();
  const {
    motionPref,
    setMotionPref,
    privacyMode,
    setPrivacyMode,
    calmMode,
    setCalmMode,
    resetSetupChecklist,
  } = useFinanceStore(
    useShallow((s) => ({
      motionPref: s.motionPref,
      setMotionPref: s.setMotionPref,
      privacyMode: s.privacyMode,
      setPrivacyMode: s.setPrivacyMode,
      calmMode: s.calmMode,
      setCalmMode: s.setCalmMode,
      resetSetupChecklist: s.resetSetupChecklist,
    }))
  );

  const handleMotionChange = (pref: MotionPreference) => {
    const targetPref = motionPref === pref && pref === 'reduced' ? 'standard' : pref;
    setMotionPref(targetPref);
  };

  const handlePrivacyToggle = () => {
    setPrivacyMode((prev) => !prev);
  };

  const handleCalmModeToggle = () => {
    setCalmMode((prev) => !prev);
  };

  return (
    <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary-tint text-primary shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-ink-1">Appearance &amp; Motion</h3>
            <p className="text-xs text-ink-3 mt-0.5">
              Control UI animation speed, count-up tweens, chart transitions, and celebration effects.
            </p>
          </div>
        </div>
        <span className="text-xs font-semibold text-primary px-3 py-1 rounded-full bg-primary-tint self-start sm:self-auto">
          {motionPref === 'system'
            ? 'System Driven'
            : motionPref === 'standard'
            ? 'Full Dynamic Motion'
            : 'Calm / Reduced'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        {MOTION_OPTIONS.map((option) => {
          const isSelected = motionPref === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => handleMotionChange(option.value)}
              className={`p-4 rounded-2xl border text-left transition-[color,background-color,border-color,box-shadow] press ${
                isSelected
                  ? 'border-primary/70 bg-primary-tint ring-1 ring-primary/30 shadow-xs'
                  : 'border-line bg-sunken hover:border-line-input'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span
                  className={`text-xs font-bold uppercase tracking-wider ${
                    isSelected ? 'text-primary' : 'text-ink-3'
                  }`}
                >
                  {option.badge}
                </span>
                {isSelected && <CheckCircle className="w-4 h-4 text-primary" />}
              </div>
              <p className="text-sm font-bold text-ink-1">{option.title}</p>
              <p className="text-xs text-ink-3 mt-1">{option.description}</p>
            </button>
          );
        })}
      </div>

      {/* Privacy & Calm Mode Experience Controls */}
      <div className="pt-4 border-t border-line space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-ink-3">
          Privacy &amp; Focus Preferences
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Privacy Mode Toggle */}
          <div className="p-4 rounded-2xl border border-line bg-sunken flex items-start justify-between gap-4">
            <div className="space-y-1 pr-2">
              <div className="flex items-center gap-2">
                {privacyMode ? (
                  <EyeOff className="w-4 h-4 text-reward" />
                ) : (
                  <Eye className="w-4 h-4 text-ink-2" />
                )}
                <span className="text-sm font-bold text-ink-1">Privacy Mode</span>
              </div>
              <p className="text-xs text-ink-3 leading-relaxed">
                Blur all monetary amounts on screen for privacy when sharing.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={privacyMode}
              aria-label="Toggle Privacy Mode"
              onClick={handlePrivacyToggle}
              className={`press relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                privacyMode ? 'bg-primary' : 'bg-line'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  privacyMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Calm Mode Toggle */}
          <div className="p-4 rounded-2xl border border-line bg-sunken flex items-start justify-between gap-4">
            <div className="space-y-1 pr-2">
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 ${calmMode ? 'text-primary' : 'text-ink-2'}`} />
                <span className="text-sm font-bold text-ink-1">Calm Mode</span>
              </div>
              <p className="text-xs text-ink-3 leading-relaxed">
                Suppress confetti and celebration particles for a tranquil experience.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={calmMode}
              aria-label="Toggle Calm Mode"
              onClick={handleCalmModeToggle}
              className={`press relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary ${
                calmMode ? 'bg-primary' : 'bg-line'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                  calmMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Reset Setup Checklist Action */}
        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-xs text-ink-3">
            Want to revisit the onboarding checklist on your dashboard?
          </p>
          <button
            type="button"
            onClick={() => {
              resetSetupChecklist();
              showToast(
                'success',
                'Checklist Reset',
                'Setup checklist has been reset. Return to Dashboard to view.'
              );
            }}
            className="press self-start sm:self-auto px-3.5 py-2.5 min-h-[44px] rounded-xl border border-line bg-surface hover:bg-sunken text-xs font-bold text-ink-1 transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 text-ink-3" />
            <span>Reset Setup Checklist</span>
          </button>
        </div>
      </div>
    </div>
  );
};
