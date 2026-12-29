import React, { useState } from 'react';
import {
  LayoutDashboard,
  Receipt,
  PieChart,
  CalendarClock,
  Tags,
  ShieldCheck,
  TrendingUp,
  Target,
  Sparkles,
  Settings,
  Moon,
  Sun,
  Plus,
  Users,
  Trophy,
  Landmark,
  FileText,
  ChevronDown,
} from 'lucide-react';
import { AnimatePresence, m } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useTotalBalance } from '../../store/hooks';
import type { AppView } from '../../store/types';
import { useGamification } from '../../context/GamificationContext';
import { AnimatedCurrency } from '../ui/AnimatedCurrency';
import { SPRING_FLUID, SPRING_MICRO, SPRING_ROLL, SPRING_SNAPPY } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ElementType;
}

interface NavSection {
  key: string;
  title?: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    key: 'overview',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    key: 'money',
    title: 'Money',
    items: [
      { id: 'accounts', label: 'Accounts & Cards', icon: Landmark },
      { id: 'transactions', label: 'Transactions', icon: Receipt },
      { id: 'budgets', label: 'Budgets', icon: PieChart },
      { id: 'recurring', label: 'Recurring Payments', icon: CalendarClock },
      { id: 'categories', label: 'Categories', icon: Tags },
    ],
  },
  {
    key: 'people',
    title: 'People',
    items: [{ id: 'people', label: 'People & Splits', icon: Users }],
  },
  {
    key: 'grow',
    title: 'Grow',
    items: [
      { id: 'investments', label: 'Investments', icon: TrendingUp },
      { id: 'tax', label: 'Tax & FY Summary', icon: FileText },
      { id: 'dreams', label: 'Goals & Dreams', icon: Target },
      { id: 'emergency', label: 'Emergency Fund', icon: ShieldCheck },
    ],
  },
  {
    key: 'insights',
    title: 'Insights',
    items: [
      { id: 'badges', label: 'Achievements', icon: Trophy },
      { id: 'ai', label: 'AI Health Summary', icon: Sparkles },
    ],
  },
];

interface SidebarProps {
  onOpenAddTx: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenAddTx }) => {
  const { currentView, setCurrentView, darkMode, setDarkMode } = useFinanceStore(
    useShallow((s) => ({
      currentView: s.currentView,
      setCurrentView: s.setCurrentView,
      darkMode: s.darkMode,
      setDarkMode: s.setDarkMode,
    }))
  );
  const totalBalance = useTotalBalance();
  const { levelInfo, totalXP } = useGamification();
  const reduced = useReducedMotion();

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const prevXPRef = React.useRef(totalXP);
  const [xpDelta, setXpDelta] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (totalXP > prevXPRef.current) {
      const delta = totalXP - prevXPRef.current;
      setXpDelta(delta);
      const timer = setTimeout(() => setXpDelta(null), 1200);
      prevXPRef.current = totalXP;
      return () => clearTimeout(timer);
    }
    prevXPRef.current = totalXP;
  }, [totalXP]);

  const progressFraction = Math.min(Math.max((levelInfo.progress || 0) / 100, 0), 1);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderNavButton = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = currentView === item.id;
    const isHovered = hoveredId === item.id;
    const isAI = item.id === 'ai';

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => setCurrentView(item.id)}
        onMouseEnter={() => setHoveredId(item.id)}
        onFocus={() => setHoveredId(item.id)}
        title={item.label}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className={`relative z-10 w-full flex items-center justify-center xl:justify-between px-2 xl:px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors duration-150 min-h-[38px] cursor-pointer ${
          isActive ? 'text-primary' : 'text-ink-2 hover:text-ink-1'
        }`}
      >
        {isHovered && !isActive && (
          <m.span
            layoutId="sidebar-hover"
            transition={reduced ? { duration: 0 } : SPRING_SNAPPY}
            className="absolute inset-0 -z-20 rounded-xl bg-sunken/80"
          />
        )}
        {isActive && (
          <m.span
            layoutId="sidebar-active"
            transition={reduced ? { duration: 0 } : SPRING_SNAPPY}
            className="absolute inset-0 -z-10 rounded-xl bg-primary-tint border border-primary/20 overflow-hidden"
          >
            <span className="hidden xl:block absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary" />
          </m.span>
        )}
        <div className="flex items-center gap-3 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? 'text-primary' : isAI ? 'text-reward' : 'text-ink-3'
            }`}
          />
          <span className="hidden xl:inline whitespace-nowrap truncate">{item.label}</span>
        </div>
      </button>
    );
  };

  return (
    <aside
      role="navigation"
      aria-label="Desktop Sidebar"
      className="hidden lg:flex flex-col lg:w-20 xl:w-64 border-r border-line bg-surface h-screen sticky top-0 z-30 select-none"
    >
      {/* Brand Header */}
      <div className="p-3 xl:p-5 border-b border-line">
        <div className="flex items-center justify-center xl:justify-start gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-reward-fill flex items-center justify-center text-ink-1 font-black text-xl shadow-xs border border-reward/30">
            ₹
          </div>
          <div className="hidden xl:block">
            <h1 className="text-lg font-black text-ink-1 leading-none tracking-tight">
              DhanVeda
            </h1>
            <p className="text-xs font-semibold text-reward mt-1">
              INR Wealth &amp; Health
            </p>
          </div>
        </div>
      </div>

      {/* Primary Action Button */}
      <div className="px-2 xl:px-4 pt-3.5 pb-2 flex justify-center">
        <m.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={SPRING_MICRO}
          onClick={onOpenAddTx}
          title="Add Transaction"
          aria-label="Add Transaction"
          className="w-11 h-11 xl:w-full xl:h-auto flex items-center justify-center gap-2 p-0 xl:px-4 xl:py-2.5 rounded-xl bg-primary hover:opacity-95 text-on-primary font-bold text-sm shadow-xs transition-opacity min-h-[44px] cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span className="hidden xl:inline">Add Transaction</span>
        </m.button>
      </div>

      {/* Navigation sections with dual layoutId hover + active pills */}
      <nav
        aria-label="Main Navigation"
        onMouseLeave={() => setHoveredId(null)}
        className="flex-1 px-2 xl:px-3 py-2 space-y-2.5 overflow-y-auto"
      >
        {NAV_SECTIONS.map((section) => {
          const containsActive = section.items.some((i) => i.id === currentView);
          const isCollapsed = Boolean(section.title && collapsedGroups[section.key] && !containsActive);

          return (
            <div key={section.key} className="space-y-0.5">
              {section.title && (
                <button
                  type="button"
                  onClick={() => toggleGroup(section.key)}
                  className="hidden xl:flex w-full items-center justify-between px-3 py-1 text-[11px] uppercase tracking-wider font-semibold text-ink-3 hover:text-ink-1 transition-colors cursor-pointer"
                >
                  <span>{section.title}</span>
                  <m.span
                    animate={{ rotate: isCollapsed ? -90 : 0 }}
                    transition={reduced ? { duration: 0 } : SPRING_MICRO}
                    className="inline-flex"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </m.span>
                </button>
              )}

              {/* Narrow lg icon rail always shows items; xl animates collapse */}
              <div className="xl:hidden space-y-0.5">{section.items.map(renderNavButton)}</div>
              <div className="hidden xl:block">
                <AnimatePresence initial={false}>
                  {!isCollapsed && (
                    <m.div
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={reduced ? { duration: 0 } : SPRING_FLUID}
                      className="space-y-0.5"
                    >
                      {section.items.map(renderNavButton)}
                    </m.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}

        {/* Settings item */}
        <div className="pt-2 border-t border-line space-y-0.5">
          {renderNavButton({ id: 'settings', label: 'Settings', icon: Settings })}
        </div>
      </nav>

      {/* Bottom Net Worth + XP Dock */}
      <div className="p-2.5 xl:p-3.5 border-t border-line space-y-2.5 bg-app/50">
        <div className="hidden xl:block p-2.5 surface-sunken rounded-xl">
          <p className="text-[11px] font-semibold text-ink-3">Bank &amp; Cash (Liquid)</p>
          <div className="mt-0.5">
            <AnimatedCurrency
              value={totalBalance}
              className="text-sm font-extrabold text-ink-1"
            />
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={() => setCurrentView('badges')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setCurrentView('badges');
            }
          }}
          aria-label={`Level ${levelInfo.level} Wealth Architect. ${levelInfo.xpToNext} XP to Level ${levelInfo.level + 1}. Click to view Achievements.`}
          className="hidden xl:block relative p-2.5 bg-reward-tint hover:bg-reward-fill/20 rounded-xl border border-reward/25 transition-colors cursor-pointer press focus:outline-none focus:ring-2 focus:ring-reward"
          title={`Level ${levelInfo.level} Wealth Architect. ${levelInfo.xpToNext} XP to Level ${levelInfo.level + 1}. Click to view Achievements.`}
        >
          {xpDelta !== null && (
            <span className="absolute -top-3 right-3 font-numeric tabular-nums font-black text-xs text-reward animate-xp-float pointer-events-none">
              +{xpDelta} XP
            </span>
          )}
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-extrabold text-xs text-reward flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-reward" /> Level {levelInfo.level}
            </span>
            <span className="font-numeric tabular-nums text-[11px] text-ink-3 font-semibold">
              {totalXP} XP
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.round(progressFraction * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="XP level progress"
            className="h-1.5 w-full bg-line rounded-full overflow-hidden contain-paint"
          >
            <m.div
              className="h-full w-full bg-reward-fill rounded-full origin-left will-change-transform"
              initial={reduced ? { scaleX: progressFraction } : { scaleX: 0 }}
              animate={{ scaleX: progressFraction }}
              transition={reduced ? { duration: 0 } : SPRING_ROLL}
            />
          </div>
        </div>

        <div className="flex items-center justify-center xl:justify-between pt-0.5">
          <span className="hidden xl:inline text-[11px] text-ink-3 pl-1">
            Local-first vault
          </span>
          <m.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.9 }}
            transition={SPRING_MICRO}
            onClick={() => setDarkMode((prev) => !prev)}
            className="p-2 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={darkMode ? 'sun' : 'moon'}
                initial={reduced ? { opacity: 1 } : { opacity: 0, rotate: -90, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.7 }}
                transition={reduced ? { duration: 0 } : SPRING_MICRO}
                className="inline-flex"
              >
                {darkMode ? (
                  <Sun className="w-4 h-4 text-reward" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </m.span>
            </AnimatePresence>
          </m.button>
        </div>
      </div>
    </aside>
  );
};
