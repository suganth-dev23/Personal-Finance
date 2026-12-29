import { useSyncExternalStore } from 'react';
import { PREF_KEYS, getPrefRaw } from '../utils/preferencesStorage';

/**
 * Returns true if the user prefers reduced motion, either via OS setting
 * (`prefers-reduced-motion: reduce`) or via the app's `data-motion="off"` override.
 * SSR-safe, synchronous fallback.
 */
export function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;

  // 1. Check DOM attribute override on <html> or <body>
  const motionAttr = document.documentElement.dataset.motion || document.body?.dataset.motion;
  if (motionAttr === 'off' || motionAttr === 'reduced') return true;
  if (motionAttr === 'on' || motionAttr === 'standard') return false;

  // 2. Check local storage override if present
  const stored = getPrefRaw(PREF_KEYS.MOTION);
  if (stored === 'off') return true;
  if (stored === 'on') return false;

  // 3. Fall back to system media query
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;
}

const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;
let mediaQuery: MediaQueryList | null = null;
let cachedSnapshot = false;

function notify() {
  const next = getPrefersReducedMotion();
  if (next === cachedSnapshot) return;
  cachedSnapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (listeners.size === 0) {
    cachedSnapshot = getPrefersReducedMotion();
    mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    mediaQuery?.addEventListener?.('change', notify);

    observer = new MutationObserver(notify);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-motion', 'data-calm', 'data-perf'],
    });

    window.addEventListener('dhanveda-motion-change', notify);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      mediaQuery?.removeEventListener?.('change', notify);
      mediaQuery = null;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      window.removeEventListener('dhanveda-motion-change', notify);
    }
  };
}

function getSnapshot(): boolean {
  return listeners.size > 0 ? cachedSnapshot : getPrefersReducedMotion();
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * React hook that dynamically tracks whether reduced motion is preferred.
 * Uses a single module-level MutationObserver and matchMedia listener.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
