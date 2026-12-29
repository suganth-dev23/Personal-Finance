import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { hashPinWithSalt } from '../../utils/crypto';
import { PREF_KEYS, getPrefRaw } from '../../utils/preferencesStorage';

interface PinLockVeilProps {
  onUnlock: () => void;
}

export const PinLockVeil: React.FC<PinLockVeilProps> = ({ onUnlock }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const expectedHash = getPrefRaw(PREF_KEYS.PIN_LOCK_HASH);
    const salt = getPrefRaw(PREF_KEYS.PIN_LOCK_SALT);
    if (!expectedHash || !salt) {
      onUnlock();
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Enter your 4-digit PIN.');
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const candidateHash = await hashPinWithSalt(pin, salt);
      if (candidateHash === expectedHash) {
        setPin('');
        onUnlock();
      } else {
        setError('Incorrect PIN. Please try again.');
        setPin('');
      }
    } catch {
      setError('Unable to verify PIN.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DhanVeda PIN Lock"
      className="fixed inset-0 z-[100] bg-app/95 backdrop-blur-md flex items-center justify-center p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs bg-surface rounded-2xl border border-line shadow-2xl p-6 text-center space-y-4"
      >
        <div className="w-12 h-12 rounded-2xl bg-primary-tint text-primary flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-lg font-extrabold text-ink-1">DhanVeda Locked</h2>
          <p className="text-xs text-ink-3 mt-1">Enter your 4-digit PIN to view your finances</p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          autoFocus
          maxLength={4}
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
            setError(null);
          }}
          placeholder="••••"
          aria-label="4-digit unlock PIN"
          className="w-full text-center rounded-xl border border-line bg-sunken px-4 py-3 text-xl font-bold font-numeric tracking-[0.6em] text-ink-1 focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
        />

        {error && (
          <p role="alert" className="text-xs font-semibold text-negative">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={checking || pin.length !== 4}
          className="w-full py-2.5 rounded-xl bg-primary hover:opacity-95 disabled:opacity-50 text-on-primary text-sm font-bold cursor-pointer transition-opacity"
        >
          {checking ? 'Verifying...' : 'Unlock'}
        </button>
      </form>
    </div>
  );
};
