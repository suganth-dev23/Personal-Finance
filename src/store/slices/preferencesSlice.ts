import type { StateCreator } from 'zustand';
import {
  PREF_KEYS,
  getPrefRaw,
  removePref,
  setPrefRaw,
} from '../../utils/preferencesStorage';
import { savePreferencesRecord } from '../persistence';
import type { FinanceStore, MotionPreference, PerfMode, PreferencesSlice } from '../types';

function readInitialDarkMode(): boolean {
  const saved = getPrefRaw(PREF_KEYS.DARK_MODE);
  if (saved !== null) return saved === 'true';
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

function readInitialMotionPref(): MotionPreference {
  const stored = getPrefRaw(PREF_KEYS.MOTION);
  if (stored === 'off') return 'reduced';
  if (stored === 'on') return 'standard';
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.motion;
    if (attr === 'off') return 'reduced';
    if (attr === 'on') return 'standard';
  }
  return 'system';
}

function readInitialPerfMode(): PerfMode {
  const stored = getPrefRaw(PREF_KEYS.PERF);
  if (stored === 'lite' || stored === 'full') return stored;
  return 'auto';
}

export function applyDarkModeDOM(next: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.add('theme-anim');
  root.classList.toggle('dark', next);
  setTimeout(() => root.classList.remove('theme-anim'), 350);
}

export function applyPrivacyDOM(next: boolean): void {
  if (typeof document === 'undefined') return;
  if (next) document.documentElement.setAttribute('data-privacy', 'on');
  else document.documentElement.removeAttribute('data-privacy');
}

export function applyCalmDOM(next: boolean): void {
  if (typeof document === 'undefined') return;
  if (next) document.documentElement.setAttribute('data-calm', 'true');
  else document.documentElement.removeAttribute('data-calm');
}

export function applyMotionDOM(pref: MotionPreference): void {
  if (typeof document === 'undefined') return;
  if (pref === 'system') delete document.documentElement.dataset.motion;
  else if (pref === 'standard') document.documentElement.dataset.motion = 'on';
  else document.documentElement.dataset.motion = 'off';
}

export function applyPerfDOM(mode: PerfMode): void {
  if (typeof document === 'undefined') return;
  if (mode === 'lite') document.documentElement.setAttribute('data-perf', 'lite');
  else if (mode === 'full') document.documentElement.setAttribute('data-perf', 'full');
  else document.documentElement.removeAttribute('data-perf');
}

export const createPreferencesSlice: StateCreator<FinanceStore, [], [], PreferencesSlice> = (
  set,
  get
) => ({
  darkMode: readInitialDarkMode(),
  setDarkMode: (val) => {
    const next = typeof val === 'function' ? val(get().darkMode) : val;
    applyDarkModeDOM(next);
    setPrefRaw(PREF_KEYS.DARK_MODE, String(next));
    set({ darkMode: next });
    savePreferencesRecord();
  },

  privacyMode: getPrefRaw(PREF_KEYS.PRIVACY) === 'on',
  setPrivacyMode: (val) => {
    const next = typeof val === 'function' ? val(get().privacyMode) : val;
    applyPrivacyDOM(next);
    setPrefRaw(PREF_KEYS.PRIVACY, next ? 'on' : 'off');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dhanveda-privacy-change', { detail: next }));
    }
    set({ privacyMode: next });
  },

  calmMode: getPrefRaw(PREF_KEYS.CALM_MODE) === 'true',
  setCalmMode: (val) => {
    const next = typeof val === 'function' ? val(get().calmMode) : val;
    applyCalmDOM(next);
    setPrefRaw(PREF_KEYS.CALM_MODE, next ? 'true' : 'false');
    if (!next && getPrefRaw(PREF_KEYS.MOTION) === 'off') {
      removePref(PREF_KEYS.MOTION);
      applyMotionDOM('system');
      set({ calmMode: next, motionPref: 'system' });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('dhanveda-motion-change'));
        window.dispatchEvent(new CustomEvent('dhanveda-calm-change', { detail: next }));
      }
      return;
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dhanveda-calm-change', { detail: next }));
    }
    set({ calmMode: next });
  },

  motionPref: readInitialMotionPref(),
  setMotionPref: (pref) => {
    applyMotionDOM(pref);
    if (pref === 'system') removePref(PREF_KEYS.MOTION);
    else if (pref === 'standard') setPrefRaw(PREF_KEYS.MOTION, 'on');
    else setPrefRaw(PREF_KEYS.MOTION, 'off');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dhanveda-motion-change'));
    }
    set({ motionPref: pref });
  },

  perfMode: readInitialPerfMode(),
  setPerfMode: (mode) => {
    applyPerfDOM(mode);
    if (mode === 'auto') removePref(PREF_KEYS.PERF);
    else setPrefRaw(PREF_KEYS.PERF, mode);
    set({ perfMode: mode });
  },

  periodMode: (() => {
    const raw = getPrefRaw(PREF_KEYS.PERIOD_MODE);
    return raw === 'quarterly' || raw === 'fy' ? raw : 'monthly';
  })(),
  setPeriodMode: (mode) => {
    setPrefRaw(PREF_KEYS.PERIOD_MODE, mode);
    set({ periodMode: mode });
  },

  autoHideOnBlur: getPrefRaw(PREF_KEYS.AUTO_HIDE_ON_BLUR) === 'true',
  setAutoHideOnBlur: (enabled) => {
    setPrefRaw(PREF_KEYS.AUTO_HIDE_ON_BLUR, enabled ? 'true' : 'false');
    set({ autoHideOnBlur: enabled });
  },

  setupChecklistDismissed: getPrefRaw(PREF_KEYS.SETUP_CHECKLIST_DISMISSED) === 'true',
  setSetupChecklistDismissed: (dismissed) => {
    if (dismissed) setPrefRaw(PREF_KEYS.SETUP_CHECKLIST_DISMISSED, 'true');
    else removePref(PREF_KEYS.SETUP_CHECKLIST_DISMISSED);
    set({ setupChecklistDismissed: dismissed });
  },
  resetSetupChecklist: () => {
    removePref(PREF_KEYS.SETUP_CHECKLIST_DISMISSED);
    set({ setupChecklistDismissed: false });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('dhanveda-checklist-reset'));
    }
  },
});
