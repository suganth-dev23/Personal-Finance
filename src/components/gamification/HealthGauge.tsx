import React from 'react';
import { ShieldCheck, TrendingUp, TrendingDown, Minus, ArrowRight, Award } from 'lucide-react';
import { m, useMotionValue, useSpring } from 'framer-motion';
import { useGamification } from '../../context/GamificationContext';
import { useFinanceStore } from '../../store/useFinanceStore';
import { SPRING_ROLL } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useLitePerf } from '../../hooks/useLitePerf';

export const HealthGauge: React.FC = () => {
 const { healthScore, unlockedCount, badges } = useGamification();
 const setCurrentView = useFinanceStore((s) => s.setCurrentView);
 const reduced = useReducedMotion();
 const isLite = useLitePerf();
 const snap = reduced || isLite;

 const {
 overallScore,
 grade,
 savingsScore,
 budgetScore,
 emergencyScore,
 debtScore,
 consistencyScore,
 trend,
 } = healthScore;

 // Arc math: Radius = 85, Center = (120, 120)
 const rawScore = Number.isFinite(overallScore) ? overallScore : 0;
 const clampedScore = Math.min(100, Math.max(0, rawScore));
 const targetFraction = clampedScore / 100;

 const progressMV = useMotionValue(snap ? targetFraction : 0);
 const smoothProgress = useSpring(progressMV, SPRING_ROLL);
 const beadRef = React.useRef<SVGGElement | null>(null);

 React.useEffect(() => {
   if (snap) {
     progressMV.jump(targetFraction);
   } else {
     progressMV.set(targetFraction);
   }
 }, [progressMV, targetFraction, snap]);

 React.useEffect(() => {
   const updateBead = (fraction: number) => {
     if (!beadRef.current) return;
     const safe = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0;
     const rad = Math.PI * (1 - safe);
     const x = (120 + 85 * Math.cos(rad)).toFixed(2);
     const y = (120 - 85 * Math.sin(rad)).toFixed(2);
     beadRef.current.setAttribute('transform', `translate(${x}, ${y})`);
   };
   updateBead(snap ? targetFraction : smoothProgress.get());
   return smoothProgress.on('change', updateBead);
 }, [smoothProgress, snap, targetFraction]);

 const initialRad = Math.PI * (1 - (snap ? targetFraction : 0));
 const initialBeadX = (120 + 85 * Math.cos(initialRad)).toFixed(2);
 const initialBeadY = (120 - 85 * Math.sin(initialRad)).toFixed(2);

 const statusColor =
 grade === 'Excellent'
 ? 'text-reward bg-reward-tint border-reward/20'
 : grade === 'Good'
 ? 'text-positive bg-positive-tint border-positive/20'
 : grade === 'Fair'
 ? 'text-warning bg-warning-tint border-warning/20'
 : 'text-negative bg-negative-tint border-negative/20';

 const statusLabel =
 grade === 'Excellent'
 ? 'Prime Financial Health'
 : grade === 'Good'
 ? 'Strong Financial Health'
 : grade === 'Fair'
 ? 'Moderate Cushion'
 : 'Requires Attention';

 // 5 Health Pillars configuration
 const pillars = [
 {
 label: 'Savings Rate',
 score: savingsScore,
 max: 25,
 unit: '% monthly saved',
 color: 'bg-positive',
 },
 {
 label: 'Budget Adherence',
 score: budgetScore,
 max: 25,
 unit: 'category discipline',
 color: 'bg-warning',
 },
 {
 label: 'Emergency Reserve',
 score: emergencyScore,
 max: 20,
 unit: 'months liquid buffer',
 color: 'bg-primary',
 },
 {
 label: 'Debt & Liabilities',
 score: debtScore,
 max: 15,
 unit: 'net peer IOUs',
 color: 'bg-primary/70',
 },
 {
 label: 'Logging Consistency',
 score: consistencyScore,
 max: 15,
 unit: 'daily active streak',
 color: 'bg-reward-fill',
 },
 ];

 return (
 <div className="relative overflow-hidden rounded-2xl surface-card p-4 sm:p-7">
 {/* Top hairline */}
 <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />

 {/* Header */}
 <div className="flex items-center justify-between gap-4 mb-4">
 <div>
 <div className="flex items-center gap-2 mb-1.5">
 <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider bg-reward-tint text-reward border border-reward/20">
 <ShieldCheck className="w-3 h-3" /> Financial Pulse
 </span>
 <span className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-bold border ${statusColor}`}>
 Grade {grade}
 </span>
 </div>
 <h3 className="text-lg sm:text-xl font-bold text-ink-1 tracking-tight">
 Financial Health Index
 </h3>
 <p className="text-xs text-ink-3">
 Real-time deterministic score calculated across 5 fiscal pillars
 </p>
 </div>

 <button
 onClick={() => setCurrentView('badges')}
 className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-reward hover:underline cursor-pointer"
 >
 <span>Vault ({unlockedCount}/{badges.length})</span>
 <ArrowRight className="w-3.5 h-3.5" />
 </button>
 </div>

 {/* Gauge and Center Visual */}
 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2">
 <div className="lg:col-span-5 flex flex-col items-center justify-center">
 <div className="relative w-56 h-36 flex items-center justify-center">
 <svg viewBox="0 0 240 140" className="w-full h-full overflow-visible">
 <defs>
 <linearGradient id="healthGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
 <stop offset="0%" stopColor="#F43F5E" />
 <stop offset="35%" stopColor="#F59E0B" />
 <stop offset="70%" stopColor="#10B981" />
 <stop offset="100%" stopColor="#F5B742" />
 </linearGradient>
 <filter id="beadBloom" x="-50%" y="-50%" width="200%" height="200%">
 <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#F5B742" floodOpacity="0.9" />
 </filter>
 </defs>

 {/* Background Track Arc */}
 <path
 d="M 35 120 A 85 85 0 0 1 205 120"
 fill="none"
 stroke="currentColor"
 strokeWidth="14"
 strokeLinecap="round"
 className="text-sunken"
 />

 {/* Active Metric Gradient Arc */}
 <m.path
 d="M 35 120 A 85 85 0 0 1 205 120"
 fill="none"
 stroke="url(#healthGaugeGrad)"
 strokeWidth="14"
 strokeLinecap="round"
 initial={snap ? { pathLength: targetFraction } : { pathLength: 0 }}
 animate={{ pathLength: targetFraction }}
 transition={snap ? { duration: 0 } : SPRING_ROLL}
 opacity={clampedScore > 0 ? 1 : 0}
 />

 {/* Glowing Endpoint Indicator Bead on the Arc Track with soft luminous bloom */}
 {clampedScore > 0 && (
 <g
 ref={beadRef}
 transform={`translate(${initialBeadX}, ${initialBeadY})`}
 filter="url(#beadBloom)"
 >
 <circle
 cx="0"
 cy="0"
 r="8"
 className="fill-surface stroke-reward"
 strokeWidth="2.5"
 />
 <circle
 cx="0"
 cy="0"
 r="3.5"
 className="fill-reward"
 />
 </g>
 )}
 </svg>

 {/* Score Number Cleanly Centered Inside Arc Cavity */}
 <div className="absolute inset-x-0 bottom-2 flex flex-col items-center justify-center pointer-events-none">
 <div className="flex items-baseline gap-1">
 <span className={`font-numeric text-3xl sm:text-4xl font-black ${
 grade === 'Needs Attention'
 ? 'text-negative'
 : grade === 'Fair'
 ? 'text-warning'
 : 'text-ink-1'
 }`}>
 {Math.round(overallScore)}
 </span>
 <span className="text-xs font-bold text-ink-3 font-numeric">/100</span>
 </div>
 </div>
 </div>

 <div className="flex items-center gap-2 mt-1">
 <span className="text-xs font-bold text-ink-1">
 {statusLabel}
 </span>
 <div className="flex items-center gap-0.5 text-xs font-semibold text-ink-3">
 {trend === 'up' ? (
 <span className="text-positive flex items-center">
 <TrendingUp className="w-3 h-3 mr-0.5" /> Improving
 </span>
 ) : trend === 'down' ? (
 <span className="text-negative bg-negative-tint border border-negative/20 px-2 py-0.5 rounded-lg flex items-center font-bold">
 <TrendingDown className="w-3 h-3 mr-0.5" /> Softening
 </span>
 ) : (
 <span className="flex items-center">
 <Minus className="w-3 h-3 mr-0.5" /> Stable
 </span>
 )}
 </div>
 </div>
 </div>

 {/* Right: 5 Pillar breakdown */}
 <div className="lg:col-span-7 space-y-2.5">
 {pillars.map((pillar, idx) => {
 const safePillarScore = Number.isFinite(pillar.score) ? pillar.score : 0;
 const safeMax = Number.isFinite(pillar.max) && pillar.max > 0 ? pillar.max : 1;
 const fraction = Math.max(0, Math.min(1, safePillarScore / safeMax));
 const pct = Math.round(fraction * 100);
 return (
 <div key={pillar.label} className="space-y-1">
 <div className="flex justify-between items-center text-xs">
 <span className="font-medium text-ink-2">
 {pillar.label}
 </span>
 <div className="flex items-center gap-1.5 font-numeric">
 <span className="font-bold text-ink-1">
 {pillar.score}
 </span>
 <span className="text-ink-3">/ {pillar.max}</span>
 <span className="text-xs text-ink-3 font-normal">
 ({pct}%)
 </span>
 </div>
 </div>

 <div
 className="h-1.5 w-full bg-sunken rounded-full overflow-hidden relative"
 role="progressbar"
 aria-valuenow={pillar.score}
 aria-valuemin={0}
 aria-valuemax={pillar.max}
 aria-label={`${pillar.label} score: ${pillar.score} out of ${pillar.max}`}
 >
 <m.div
 className={`h-full w-full origin-left rounded-full relative overflow-hidden ${pillar.color}`}
 initial={snap ? { scaleX: fraction } : { scaleX: 0 }}
 animate={{ scaleX: fraction }}
 transition={snap ? { duration: 0 } : { ...SPRING_ROLL, delay: idx * 0.045 }}
 >
 <div className="absolute inset-0 bg-gradient-to-b from-white/25 to-transparent pointer-events-none rounded-full" />
 </m.div>
 </div>
 </div>
 );
 })}
 </div>
 </div>

 {/* Footer link to Badges & Dynamic Advice */}
 {(() => {
 const isDeclining = trend === 'down' || grade === 'Needs Attention';
 const adviceTip =
 budgetScore < 15
 ? 'Alert: Spending exceeding category limits is weighing down your score. Review your active budget caps.'
 : savingsScore < 12
 ? 'Tip: Monthly savings rate is under pressure. Lowering discretionary spend will boost your score.'
 : debtScore < 10
 ? 'Tip: Outstanding peer split balances are pending. Settle balances to recover points.'
 : consistencyScore < 8
 ? 'Tip: Daily logging momentum slowed down. Record today’s activity to restore consistency.'
 : 'Score softening this week — review recent expenses and budget caps to return to prime grade.';

 return (
 <div className="mt-5 pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
 <div className="flex items-center gap-2 text-xs">
 {isDeclining ? (
 <span className="flex items-center gap-1.5 text-negative font-medium">
 <TrendingDown className="w-4 h-4 shrink-0 text-negative" />
 <span>{adviceTip}</span>
 </span>
 ) : (
 <span className="flex items-center gap-2 text-ink-3">
 <Award className="w-4 h-4 shrink-0 text-reward" />
 <span>Keep your savings rate above 20% &amp; maintain category budgets to reach Level 90+ score.</span>
 </span>
 )}
 </div>

 <button
 onClick={() => setCurrentView('badges')}
 className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sunken hover:bg-line text-xs font-semibold text-ink-1 transition-colors self-start sm:self-auto shrink-0 cursor-pointer"
 >
 <span>Achievement Vault</span>
 <ArrowRight className="w-3.5 h-3.5" />
 </button>
 </div>
 );
 })()}
 </div>
 );
};
