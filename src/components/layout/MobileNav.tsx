import React from 'react';
import {
  LayoutDashboard,
  Receipt,
  Users,
  MoreHorizontal,
  Plus,
} from 'lucide-react';
import { m } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { SPRING_MICRO, SPRING_SNAPPY } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface MobileNavProps {
  onOpenMore: () => void;
  onOpenAddTx: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ onOpenMore, onOpenAddTx }) => {
  const { currentView, setCurrentView } = useFinanceStore(
    useShallow((s) => ({
      currentView: s.currentView,
      setCurrentView: s.setCurrentView,
    }))
  );
  const reduced = useReducedMotion();

  const renderTab = (
    id: 'dashboard' | 'transactions' | 'people',
    label: string,
    Icon: React.ElementType
  ) => {
    const isActive = currentView === id;
    return (
      <m.button
        type="button"
        whileTap={reduced ? undefined : { scale: 0.9 }}
        transition={SPRING_MICRO}
        onClick={() => setCurrentView(id)}
        aria-label={label}
        aria-current={isActive ? 'page' : undefined}
        className={`relative z-10 flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-2xl transition-colors duration-150 ${
          isActive ? 'text-primary font-bold' : 'text-ink-3 font-medium hover:text-ink-1'
        }`}
      >
        {isActive && (
          <m.span
            layoutId="mobile-nav-pill"
            transition={reduced ? { duration: 0 } : SPRING_SNAPPY}
            className="absolute inset-x-1 inset-y-0.5 -z-10 rounded-2xl bg-primary-tint"
          />
        )}
        <m.span
          animate={reduced ? undefined : { scale: isActive ? 1.12 : 1, y: isActive ? -1 : 0 }}
          transition={SPRING_MICRO}
          className="inline-flex"
        >
          <Icon className="w-5 h-5" />
        </m.span>
        <span className="text-[11px] mt-0.5 tracking-tight font-semibold">{label}</span>
      </m.button>
    );
  };

  return (
    <nav
      role="navigation"
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 surface-glass border-t border-line px-3 py-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center justify-between"
    >
      {renderTab('dashboard', 'Home', LayoutDashboard)}
      {renderTab('transactions', 'History', Receipt)}

      {/* Center Elevated Quick-Add FAB */}
      <div className="flex-shrink-0 px-2">
        <m.button
          type="button"
          whileTap={reduced ? undefined : { scale: 0.92 }}
          transition={SPRING_MICRO}
          onClick={onOpenAddTx}
          aria-label="Add transaction or split bill"
          className="relative -top-3 w-12 h-12 rounded-2xl bg-primary text-on-primary flex items-center justify-center shadow-lg border-2 border-surface cursor-pointer"
        >
          <Plus className="w-6 h-6 stroke-[2.75]" />
        </m.button>
      </div>

      {renderTab('people', 'Splits', Users)}

      <m.button
        type="button"
        whileTap={reduced ? undefined : { scale: 0.9 }}
        transition={SPRING_MICRO}
        onClick={onOpenMore}
        aria-label="Open more tools and views"
        aria-haspopup="dialog"
        className="flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-2xl text-ink-3 font-medium hover:text-ink-1 transition-colors duration-150"
      >
        <MoreHorizontal className="w-5 h-5" />
        <span className="text-[11px] mt-0.5 tracking-tight font-semibold">More</span>
      </m.button>
    </nav>
  );
};
