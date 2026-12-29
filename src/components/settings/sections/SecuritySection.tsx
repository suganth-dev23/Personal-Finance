import React, { useState } from 'react';
import { EyeOff, KeyRound, Lock, Shield, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../../store/useFinanceStore';
import { useToast } from '../../../context/ToastContext';
import { generateSaltHex, hashPinWithSalt } from '../../../utils/crypto';
import { PREF_KEYS, getPrefRaw, removePref, setPrefRaw } from '../../../utils/preferencesStorage';

export const SecuritySection: React.FC = () => {
  const { showToast } = useToast();
  const { autoHideOnBlur, setAutoHideOnBlur } = useFinanceStore(
    useShallow((s) => ({
      autoHideOnBlur: s.autoHideOnBlur,
      setAutoHideOnBlur: s.setAutoHideOnBlur,
    }))
  );

  const [hasPin, setHasPin] = useState<boolean>(() =>
    Boolean(getPrefRaw(PREF_KEYS.PIN_LOCK_HASH) && getPrefRaw(PREF_KEYS.PIN_LOCK_SALT))
  );
  const [pinInput, setPinInput] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(pinInput)) {
      setError('PIN must be exactly 4 digits.');
      return;
    }
    if (pinInput !== confirmPin) {
      setError('PINs do not match.');
      return;
    }
    setSaving(true);
    try {
      const salt = generateSaltHex(16);
      const hash = await hashPinWithSalt(pinInput, salt);
      setPrefRaw(PREF_KEYS.PIN_LOCK_SALT, salt);
      setPrefRaw(PREF_KEYS.PIN_LOCK_HASH, hash);
      setHasPin(true);
      setPinInput('');
      setConfirmPin('');
      showToast('success', 'PIN Lock Enabled', 'Stored locally as a salted SHA-256 hash.');
    } catch {
      setError('Web Crypto API unavailable in this context.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePin = () => {
    removePref(PREF_KEYS.PIN_LOCK_HASH);
    removePref(PREF_KEYS.PIN_LOCK_SALT);
    setHasPin(false);
    showToast('info', 'PIN Lock Disabled', 'Your device will no longer prompt for a 4-digit PIN.');
  };

  return (
    <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-5">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-primary-tint text-primary shrink-0">
          <Shield className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-ink-1">Privacy Shield &amp; PIN Lock</h3>
          <p className="text-xs text-ink-3 mt-0.5">
            Shoulder-surfing protection for shared devices and app switching
          </p>
        </div>
      </div>

      {/* Auto-hide balances toggle */}
      <label className="flex items-center justify-between gap-4 p-4 rounded-xl bg-sunken border border-line cursor-pointer">
        <div className="flex items-start gap-3">
          <EyeOff className="w-4 h-4 text-primary mt-0.5 shrink-0" />
          <div>
            <span className="block text-sm font-bold text-ink-1">
              Auto-hide balances when switching apps
            </span>
            <span className="block text-xs text-ink-3 mt-0.5">
              Automatically enables Privacy Mode blur whenever the browser tab loses focus or is hidden.
            </span>
          </div>
        </div>
        <input
          type="checkbox"
          checked={autoHideOnBlur}
          onChange={(e) => {
            setAutoHideOnBlur(e.target.checked);
            showToast(
              'info',
              e.target.checked ? 'Auto-Hide Enabled' : 'Auto-Hide Disabled',
              e.target.checked
                ? 'Balances will blur automatically when switching tabs.'
                : 'Privacy Mode stays under manual control.'
            );
          }}
          className="h-4 w-4 rounded-lg border-line text-primary focus:ring-primary shrink-0"
        />
      </label>

      {/* Optional 4-digit PIN Lock */}
      <div className="p-4 rounded-xl bg-sunken border border-line space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />
            <span className="text-sm font-bold text-ink-1">Optional 4-Digit PIN Veil</span>
          </div>
          {hasPin && (
            <span className="px-2 py-0.5 rounded-lg bg-positive-tint text-positive text-xs font-bold">
              Active
            </span>
          )}
        </div>

        <p className="text-xs text-ink-3">
          Stored strictly locally as a salted SHA-256 hash. This protects against casual shoulder-surfing (not forensic access).
        </p>

        {hasPin ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRemovePin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-negative-tint text-negative border border-negative/25 text-xs font-bold cursor-pointer hover:opacity-90 transition-opacity"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove PIN Lock
            </button>
          </div>
        ) : (
          <form onSubmit={handleSavePin} className="space-y-3">
            {error && (
              <p role="alert" className="text-xs font-semibold text-negative">
                {error}
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Enter 4-digit PIN"
                aria-label="Enter 4-digit PIN"
                className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-numeric tracking-[0.4em] text-ink-1 focus:border-primary focus:outline-none"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Confirm 4-digit PIN"
                aria-label="Confirm 4-digit PIN"
                className="w-full rounded-lg border border-line bg-surface px-3.5 py-2 text-sm font-numeric tracking-[0.4em] text-ink-1 focus:border-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:opacity-95 text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Enable PIN Lock'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
