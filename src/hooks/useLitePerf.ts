import { useState, useEffect } from 'react';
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

export function useLitePerf(): boolean {
  const [isLite, setIsLite] = useState(getIsLitePerf);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsLite(getIsLitePerf());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-perf'],
    });
    return () => observer.disconnect();
  }, []);

  return isLite;
}
