import { useSyncExternalStore } from 'react';
import { PREF_KEYS, getPrefRaw } from '../utils/preferencesStorage';

export function getIsLitePerf(): boolean {
  if (typeof window === 'undefined') return false;
  const attr = document.documentElement.getAttribute('data-perf');
  if (attr === 'lite') return true;
  if (attr === 'full') return false;
  const perf = getPrefRaw(PREF_KEYS.PERF);
  if (perf === 'lite') return true;
  if (perf === 'full') return false;
  const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const isLowEnd = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
                   (deviceMemory && deviceMemory <= 4);
  return Boolean(isLowEnd);
}

const listeners = new Set<() => void>();
let observer: MutationObserver | null = null;
let cachedSnapshot = false;

function notify() {
  const next = getIsLitePerf();
  if (next === cachedSnapshot) return;
  cachedSnapshot = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (listeners.size === 0) {
    cachedSnapshot = getIsLitePerf();
    observer = new MutationObserver(notify);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-perf'],
    });
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && observer) {
      observer.disconnect();
      observer = null;
    }
  };
}

function getSnapshot(): boolean {
  return listeners.size > 0 ? cachedSnapshot : getIsLitePerf();
}

function getServerSnapshot(): boolean {
  return false;
}

export function useLitePerf(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
