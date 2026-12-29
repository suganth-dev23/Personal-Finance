/**
 * Safe, typed localStorage wrapper for DhanVeda preferences and non-financial metadata.
 * Never throws in restricted/private-browsing iframes and validates JSON safely.
 */

export const PREF_KEYS = {
  DARK_MODE: 'dhanveda_dark_mode',
  PRIVACY: 'dhanveda_privacy',
  CALM_MODE: 'dhanveda_calm_mode',
  MOTION: 'dhanveda_motion',
  PERF: 'dhanveda_perf',
  SETUP_CHECKLIST_DISMISSED: 'dhanveda_setup_checklist_dismissed',
  CUSTOM_AUTO_RULES: 'dhanveda_custom_auto_rules',
  DEVICE_ID: 'dhanveda_device_id',
  GOOGLE_CLIENT_ID: 'dhanveda_google_client_id',
  DRIVE_SYNC_ENABLED: 'dhanveda_drive_sync_enabled',
  LAST_SYNCED_AT: 'dhanveda_last_synced_at',
  AUTO_HIDE_ON_BLUR: 'dhanveda_auto_hide_on_blur',
  PIN_LOCK_HASH: 'dhanveda_pin_lock_hash',
  PIN_LOCK_SALT: 'dhanveda_pin_lock_salt',
  PERIOD_MODE: 'dhanveda_period_mode',
  DRIVE_SYNC_ETAG: 'dhanveda_drive_sync_etag',
} as const;

export type PrefKey = (typeof PREF_KEYS)[keyof typeof PREF_KEYS];

export function getPrefRaw(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setPrefRaw(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or iframe security failures
  }
}

export function removePref(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage failures
  }
}

export function getPrefJSON<T>(key: string, fallback: T): T {
  const raw = getPrefRaw(key);
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed === undefined ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

export function setPrefJSON<T>(key: string, value: T): void {
  try {
    setPrefRaw(key, JSON.stringify(value));
  } catch {
    // Ignore serialization failures
  }
}

export function getPrefBool(key: string, fallback: boolean): boolean {
  const raw = getPrefRaw(key);
  if (raw === null) return fallback;
  if (raw === 'true' || raw === 'on' || raw === '1') return true;
  if (raw === 'false' || raw === 'off' || raw === '0') return false;
  return fallback;
}
