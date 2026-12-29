import React, { useState, useEffect, useCallback } from 'react';
import { m } from 'framer-motion';
import { Delete, Lock, Unlock } from 'lucide-react';
import { hashPinWithSalt } from '../../utils/crypto';
import { PREF_KEYS, getPrefRaw } from '../../utils/preferencesStorage';
import { SPRING_BOUNCY, SPRING_FLUID, SPRING_MICRO } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface PinLockVeilProps {
  onUnlock: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clear', '0', 'back'] as const;

export const PinLockVeil: React.FC<PinLockVeilProps> = ({ onUnlock }) => {
  const reduced = useReducedMotion();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const [unlocked, setUnlocked] = useState(false);

  const verifyPin = useCallback(
    async (candidate: string) => {
      const expectedHash = getPrefRaw(PREF_KEYS.PIN_LOCK_HASH);
      const salt = getPrefRaw(PREF_KEYS.PIN_LOCK_SALT);
      if (!expectedHash || !salt) {
        onUnlock();
        return;
      }
      setChecking(true);
      setError(null);
      try {
        const candidateHash = await hashPinWithSalt(candidate, salt);
        if (candidateHash === expectedHash) {
          setUnlocked(true);
          window.setTimeout(() => onUnlock(), reduced ? 0 : 220);
        } else {
          setError('Incorrect PIN. Please try again.');
          setShakeTick((t) => t + 1);
          window.setTimeout(() => setPin(''), 180);
        }
      } catch {
        setError('Unable to verify PIN.');
        setPin('');
      } finally {
        setChecking(false);
      }
    },
    [onUnlock, reduced]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (checking || unlocked) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = `${prev}${digit}`;
        if (next.length === 4) {
          void verifyPin(next);
        }
        return next;
      });
    },
    [checking, unlocked, verifyPin]
  );

  const backspace = useCallback(() => {
    if (checking || unlocked) return;
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, [checking, unlocked]);

  const clearAll = useCallback(() => {
    if (checking || unlocked) return;
    setError(null);
    setPin('');
  }, [checking, unlocked]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, backspace, clearAll]);

  return (
    <m.div
      role="dialog"
      aria-modal="true"
      aria-label="DhanVeda PIN Lock"
      initial={reduced ? { opacity: 1 } : { opacity: 0 }}
      animate={unlocked ? { opacity: 0, scale: 1.06 } : { opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0 } : SPRING_FLUID}
      className="fixed inset-0 z-[100] bg-app/95 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <m.div
        key={shakeTick}
        initial={shakeTick > 0 && !reduced ? { x: 0 } : { opacity: 1, scale: 0.96 }}
        animate={
          shakeTick > 0 && !reduced
            ? { x: [0, -10, 10, -6, 6, 0], opacity: 1, scale: 1 }
            : { x: 0, opacity: 1, scale: 1 }
        }
        transition={
          shakeTick > 0 ? { duration: 0.36, ease: 'easeInOut' } : SPRING_FLUID
        }
        className="w-full max-w-xs surface-glass bg-surface/95 rounded-2xl border border-line p-6 text-center space-y-5"
      >
        <m.div
          animate={unlocked && !reduced ? { scale: 1.15 } : { scale: 1 }}
          transition={SPRING_BOUNCY}
          className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto transition-colors ${
            unlocked
              ? 'bg-positive-tint text-positive'
              : error
              ? 'bg-negative-tint text-negative'
              : 'bg-primary-tint text-primary'
          }`}
        >
          {unlocked ? <Unlock className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
        </m.div>

        <div>
          <h2 className="text-lg font-extrabold text-ink-1">
            {unlocked ? 'Vault Unlocked' : 'DhanVeda Locked'}
          </h2>
          <p className="text-xs text-ink-3 mt-1">
            Enter your 4-digit PIN to view your finances
          </p>
        </div>

        {/* 4 Circular PIN Dot Indicators */}
        <div
          aria-label={`${pin.length} of 4 digits entered`}
          className="flex items-center justify-center gap-4 py-1"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <m.span
                key={idx}
                animate={
                  reduced
                    ? undefined
                    : { scale: filled ? 1.25 : 1 }
                }
                transition={SPRING_MICRO}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-colors ${
                  unlocked
                    ? 'bg-positive border-positive'
                    : error
                    ? 'bg-negative border-negative'
                    : filled
                    ? 'bg-primary border-primary'
                    : 'bg-sunken border-line-input/60'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[16px]">
          {error && (
            <p role="alert" className="text-xs font-semibold text-negative">
              {error}
            </p>
          )}
          {checking && !error && (
            <p className="text-xs font-medium text-ink-3">Verifying...</p>
          )}
        </div>

        {/* Tactile 3×4 Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {KEYPAD_KEYS.map((key) => {
            if (key === 'clear') {
              return (
                <m.button
                  key={key}
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.92 }}
                  transition={SPRING_MICRO}
                  onClick={clearAll}
                  disabled={checking || unlocked || pin.length === 0}
                  className="h-12 rounded-xl bg-sunken hover:bg-line/70 disabled:opacity-40 text-xs font-bold text-ink-2 cursor-pointer transition-colors"
                >
                  Clear
                </m.button>
              );
            }
            if (key === 'back') {
              return (
                <m.button
                  key={key}
                  type="button"
                  whileTap={reduced ? undefined : { scale: 0.92 }}
                  transition={SPRING_MICRO}
                  onClick={backspace}
                  disabled={checking || unlocked || pin.length === 0}
                  aria-label="Backspace"
                  className="h-12 rounded-xl bg-sunken hover:bg-line/70 disabled:opacity-40 flex items-center justify-center text-ink-2 cursor-pointer transition-colors"
                >
                  <Delete className="w-4 h-4" />
                </m.button>
              );
            }
            return (
              <m.button
                key={key}
                type="button"
                whileTap={reduced ? undefined : { scale: 0.92 }}
                transition={SPRING_MICRO}
                onClick={() => appendDigit(key)}
                disabled={checking || unlocked}
                className="h-12 rounded-xl surface-card hover:bg-sunken disabled:opacity-50 text-lg font-extrabold font-numeric text-ink-1 cursor-pointer transition-colors"
              >
                {key}
              </m.button>
            );
          })}
        </div>
      </m.div>
    </m.div>
  );
};
