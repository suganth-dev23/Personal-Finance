import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Sparkles, Star, CheckCircle2 } from 'lucide-react';
import { AnimatePresence, m } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { Badge, BadgeTier } from '../../types/finance';
import { IconRenderer } from '../common/IconRenderer';
import { dualSideCannons } from '../../utils/confetti';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { SPRING_BOUNCY, SPRING_MICRO } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

const TIER_CONFIG: Record<BadgeTier, { label: string; border: string; bg: string; text: string; glow: string }> = {
 bronze: {
 label: 'Bronze Achievement',
 border: 'border-warning/40',
 bg: 'bg-warning-tint text-warning',
 text: 'text-warning',
 glow: 'rgba(180, 83, 9, 0.25)',
 },
 silver: {
 label: 'Silver Achievement',
 border: 'border-line-input',
 bg: 'bg-sunken text-ink-2',
 text: 'text-ink-2',
 glow: 'rgba(148, 163, 184, 0.25)',
 },
 gold: {
 label: 'Gold Achievement',
 border: 'border-reward',
 bg: 'bg-reward-tint text-reward',
 text: 'text-reward',
 glow: 'rgba(245, 183, 66, 0.35)',
 },
 diamond: {
 label: 'Diamond Achievement',
 border: 'border-primary',
 bg: 'bg-primary-tint text-primary',
 text: 'text-primary',
 glow: 'rgba(56, 189, 248, 0.35)',
 },
};

export interface BadgePopupProps {
  initialQueue?: Badge[];
}

export const BadgePopup: React.FC<BadgePopupProps> = ({ initialQueue = [] }) => {
 const reduced = useReducedMotion();
 const isLite = useLitePerf();
 const snap = reduced || isLite;

 const { subscribeFinanceEvent, setCurrentView } = useFinanceStore(
 useShallow((s) => ({
 subscribeFinanceEvent: s.subscribeFinanceEvent,
 setCurrentView: s.setCurrentView,
 }))
 );
 const [badgeQueue, setBadgeQueue] = useState<Badge[]>(() => initialQueue);
 const autoDismissTimerRef = useRef<NodeJS.Timeout | null>(null);

 const currentBadge = badgeQueue[0] || null;

 useScrollLock(Boolean(currentBadge));

 // Subscribe to badge_earned finance event
 useEffect(() => {
 if (!subscribeFinanceEvent) return;

 const unsubscribe = subscribeFinanceEvent((event) => {
 if (event.type === 'badge_earned' && event.badge) {
 setBadgeQueue(prev => [...prev, event.badge as Badge]);
 }
 });

 return unsubscribe;
 }, [subscribeFinanceEvent]);

  const handleDismiss = useCallback(() => {
    if (autoDismissTimerRef.current) {
      clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
    setBadgeQueue(prev => prev.slice(1));
  }, []);

  // Handle celebration for active badge
  const activeBadgeId = currentBadge?.id;
  useEffect(() => {
    if (activeBadgeId) {
      dualSideCannons();

      if (autoDismissTimerRef.current) {
        clearTimeout(autoDismissTimerRef.current);
      }
      autoDismissTimerRef.current = setTimeout(() => {
        handleDismiss();
      }, 5000);
    }
  }, [activeBadgeId, handleDismiss]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (autoDismissTimerRef.current) clearTimeout(autoDismissTimerRef.current);
    };
  }, []);

 const handleViewVault = useCallback(() => {
 handleDismiss();
 setCurrentView('badges');
 }, [handleDismiss, setCurrentView]);

 const focusTrapRef = useFocusTrap<HTMLDivElement>({
 isActive: Boolean(currentBadge),
 onEscape: handleDismiss,
 });

 if (typeof document === 'undefined') {
 return null;
 }

 const tier = currentBadge?.tier || 'bronze';
 const config = TIER_CONFIG[tier];

 return createPortal(
 <AnimatePresence>
 {currentBadge && (
 <div
 key={currentBadge.id}
 ref={focusTrapRef}
 role="dialog"
 aria-modal="true"
 aria-labelledby="badge-title"
 aria-describedby="badge-desc"
 className="fixed inset-0 z-50 flex items-center justify-center p-4"
 >
 {/* Backdrop */}
 <m.div
 className="fixed inset-0 bg-black/60"
 initial={snap ? { opacity: 1 } : { opacity: 0 }}
 animate={{ opacity: 1 }}
 exit={{ opacity: 0 }}
 transition={{ duration: snap ? 0 : 0.18 }}
 onClick={handleDismiss}
 />

 {/* Celebratory Modal Card */}
 <m.div
 className={`relative z-10 max-w-md w-full rounded-2xl surface-glass border-2 ${config.border} p-7 text-center overflow-hidden`}
 initial={snap ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.88, y: 18 }}
 animate={{ opacity: 1, scale: 1, y: 0 }}
 exit={snap ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 10 }}
 transition={snap ? { duration: 0 } : SPRING_BOUNCY}
 style={{
 boxShadow: `0 20px 50px -10px ${config.glow}`,
 }}
 >
 {/* Background decorative radiant glow */}
 <div
 className="absolute -top-16 left-1/2 -translate-x-1/2 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-60"
 style={{ backgroundColor: config.glow }}
 />

 {/* Close Button */}
 <button
 onClick={handleDismiss}
 aria-label="Close notification"
 className="absolute top-4 right-4 p-2 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors press cursor-pointer"
 >
 <X className="w-5 h-5" />
 </button>

 {/* Header Tier Pill */}
 <div
 className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-5 border border-current shadow-xs"
 style={{ backgroundColor: `${config.glow}`, color: 'inherit' }}
 >
 <Sparkles className="w-3.5 h-3.5 text-reward" />
 <span className={config.text}>{config.label}</span>
 </div>

 {/* Center Badge Icon Container */}
 <div className="relative mx-auto w-24 h-24 mb-5 flex items-center justify-center">
 {/* Animated concentric rings */}
 <div className="absolute inset-0 rounded-2xl border border-dashed border-reward/40 animate-spin-slow pointer-events-none" />
 <m.div
 className={`w-20 h-20 rounded-2xl flex items-center justify-center shadow-lg ${config.bg} border ${config.border}`}
 initial={snap ? { scale: 1, rotate: 0 } : { scale: 0.45, rotate: -12 }}
 animate={{ scale: 1, rotate: 0 }}
 transition={snap ? { duration: 0 } : { ...SPRING_BOUNCY, delay: 0.06 }}
 >
 <IconRenderer
 name={currentBadge.icon || 'Award'}
 className={`w-10 h-10 ${config.text}`}
 />
 </m.div>
 <m.div
 className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-positive text-surface flex items-center justify-center shadow-md"
 initial={snap ? { scale: 1 } : { scale: 0 }}
 animate={{ scale: 1 }}
 transition={snap ? { duration: 0 } : { ...SPRING_MICRO, delay: 0.16 }}
 >
 <CheckCircle2 className="w-4 h-4" />
 </m.div>
 </div>

 {/* Badge Title & XP */}
 <h3 id="badge-title" className="text-2xl font-black text-ink-1 tracking-tight mb-2">
 {currentBadge.name}
 </h3>
 <p id="badge-desc" className="text-sm text-ink-2 leading-relaxed max-w-xs mx-auto mb-5">
 {currentBadge.description}
 </p>

 {/* XP Award Pill */}
 <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-reward-tint text-reward border border-reward/25 mb-6">
 <Star className="w-4 h-4 fill-reward text-reward" />
 <span className="font-numeric font-extrabold text-base">+{currentBadge.xp} XP</span>
 <span className="text-xs font-semibold text-ink-3">added to your score</span>
 </div>

 {/* Actions */}
 <div className="flex items-center gap-3">
 <button
 onClick={handleViewVault}
 className="flex-1 py-3 px-4 rounded-xl bg-sunken hover:bg-line text-ink-1 text-xs sm:text-sm font-bold transition-colors press cursor-pointer"
 >
 View Trophy Vault
 </button>
 <button
 onClick={handleDismiss}
 className="flex-1 py-3 px-4 rounded-xl bg-reward-fill text-[#14181F] hover:opacity-95 text-xs sm:text-sm font-bold shadow-sm transition-opacity press cursor-pointer"
 >
 Collect &amp; Continue
 </button>
 </div>
 </m.div>
 </div>
 )}
 </AnimatePresence>,
 document.body
 );
};
