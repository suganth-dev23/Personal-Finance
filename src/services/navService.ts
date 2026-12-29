/**
 * Opt-in AMFI Mutual Fund NAV Auto-Refresh Service.
 * Fetches latest NAV strictly on explicit user click ("Sync NAVs") from api.mfapi.in
 * with a 5-second AbortController timeout and graceful offline fallback.
 */

import type { Investment } from '../types/finance';

export interface NavQuote {
  schemeCode: string;
  schemeName: string;
  nav: number;
  date: string;
}

export interface NavSyncResult {
  updated: Array<{ id: string; name: string; nav: number; date: string; newValue: number }>;
  failed: Array<{ id: string; name: string; reason: string }>;
  skipped: number;
}

const MFAPI_BASE = 'https://api.mfapi.in/mf';
const FETCH_TIMEOUT_MS = 5000;

export async function fetchLatestNav(
  schemeCode: string,
  fetchFn: typeof fetch = fetch
): Promise<NavQuote> {
  const cleanCode = schemeCode.trim();
  if (!/^\d{4,10}$/.test(cleanCode)) {
    throw new Error(`Invalid AMFI scheme code: "${cleanCode}"`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const res = await fetchFn(`${MFAPI_BASE}/${encodeURIComponent(cleanCode)}/latest`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching NAV for ${cleanCode}`);
    }
    const json = (await res.json()) as {
      meta?: { scheme_name?: string; scheme_code?: number | string };
      data?: Array<{ date?: string; nav?: string }>;
    };
    const latest = json.data?.[0];
    const navNum = latest?.nav ? parseFloat(latest.nav) : NaN;
    if (!Number.isFinite(navNum) || navNum <= 0) {
      throw new Error(`No valid NAV returned for scheme ${cleanCode}`);
    }
    return {
      schemeCode: cleanCode,
      schemeName: json.meta?.scheme_name ?? cleanCode,
      nav: navNum,
      date: latest?.date ?? '',
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`Timed out after ${FETCH_TIMEOUT_MS / 1000}s fetching scheme ${cleanCode}`);
    }
    throw err instanceof Error ? err : new Error('Network error fetching NAV');
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Computes updated valuations for all mutual funds with both `amfiSchemeCode` and `units > 0`.
 * Never throws unhandled rejections; gracefully collects per-fund failures (including offline).
 */
export async function syncMutualFundNavs(
  investments: readonly Investment[],
  fetchFn: typeof fetch = fetch
): Promise<NavSyncResult> {
  const result: NavSyncResult = { updated: [], failed: [], skipped: 0 };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const eligible = investments.filter(
      (i) => i.amfiSchemeCode && i.units !== undefined && i.units > 0
    );
    return {
      updated: [],
      failed: eligible.map((i) => ({ id: i.id, name: i.name, reason: 'Offline — skipped NAV sync' })),
      skipped: investments.length - eligible.length,
    };
  }

  for (const inv of investments) {
    const code = inv.amfiSchemeCode?.trim();
    const units = inv.units;
    if (!code || units === undefined || !Number.isFinite(units) || units <= 0) {
      result.skipped++;
      continue;
    }
    try {
      const quote = await fetchLatestNav(code, fetchFn);
      const newValue = Number((units * quote.nav).toFixed(2));
      result.updated.push({
        id: inv.id,
        name: inv.name,
        nav: quote.nav,
        date: quote.date,
        newValue,
      });
    } catch (err: unknown) {
      result.failed.push({
        id: inv.id,
        name: inv.name,
        reason: err instanceof Error ? err.message : 'Unable to fetch NAV',
      });
    }
  }

  return result;
}
