import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m, useMotionValue, animate } from 'framer-motion';
import {
  X,
  Tags,
  ShieldCheck,
  Settings,
  Sparkles,
  Sun,
  Moon,
  CalendarClock,
  Trophy,
  PieChart,
  TrendingUp,
  Target,
  FileSpreadsheet,
  Search,
  Landmark,
  FileText,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import type { AppView } from '../../store/types';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useScrollLock } from '../../hooks/useScrollLock';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { registerOverlay } from '../../utils/overlayStack';
import { SPRING_FLUID } from '../../lib/motion-tokens';

interface MobileMoreDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface DrawerSection {
  title: string;
  items: { id: AppView; label: string; desc: string; icon: React.ElementType; fullWidth?: boolean }[];
}

const DRAWER_SECTIONS: DrawerSection[] = [
  {
    title: 'Money',
    items: [
      { id: 'accounts', label: 'Accounts & Cards', desc: 'Banks & credit cards', icon: Landmark },
      { id: 'budgets', label: 'Budgets', desc: 'Category limits', icon: PieChart },
      { id: 'recurring', label: 'Recurring Payments', desc: 'Bills & EMIs', icon: CalendarClock },
      { id: 'categories', label: 'Categories', desc: 'Tags & colors', icon: Tags },
    ],
  },
  {
    title: 'Grow',
    items: [
      { id: 'investments', label: 'Investments', desc: 'Portfolio & assets', icon: TrendingUp },
      { id: 'tax', label: 'Tax & FY', desc: '80C, 80D & LTCG', icon: FileText },
      { id: 'dreams', label: 'Goals & Dreams', desc: 'Target milestones', icon: Target },
      { id: 'emergency', label: 'Emergency Fund', desc: 'Safety runway', icon: ShieldCheck },
    ],
  },
  {
    title: 'Insights',
    items: [
      { id: 'ai', label: 'AI Health Summary', desc: 'Smart advisor', icon: Sparkles },
      { id: 'badges', label: 'Achievements', desc: 'Milestones & XP', icon: Trophy },
    ],
  },
  {
    title: 'Configuration',
    items: [
      { id: 'import', label: 'Import Statement', desc: 'PDF & CSV bank statements', icon: FileSpreadsheet },
      { id: 'settings', label: 'Settings', desc: 'Drive Sync & Backup', icon: Settings },
    ],
  },
];

export const MobileMoreDrawer: React.FC<MobileMoreDrawerProps> = ({ isOpen, onClose }) => {
  const { currentView, setCurrentView, darkMode, setDarkMode } = useFinanceStore(
    useShallow((s) => ({
      currentView: s.currentView,
      setCurrentView: s.setCurrentView,
      darkMode: s.darkMode,
      setDarkMode: s.setDarkMode,
    }))
  );
  const [searchQuery, setSearchQuery] = useState('');
  const reduced = useReducedMotion();

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    return registerOverlay('mobile-more-drawer', () => onCloseRef.current());
  }, [isOpen]);

  const focusTrapRef = useFocusTrap<HTMLDivElement>({
    isActive: isOpen,
    onEscape: onClose,
  });

  const dragY = useMotionValue(0);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (!isOpen && prevIsOpen) {
    setPrevIsOpen(false);
    setSearchQuery('');
  } else if (isOpen && !prevIsOpen) {
    setPrevIsOpen(true);
  }

  useEffect(() => {
    if (!isOpen) dragY.set(0);
  }, [isOpen, dragY]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    dragStartYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    dragY.set(rawDy < 0 ? -Math.sqrt(Math.abs(rawDy)) * 3 : rawDy);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const rawDy = e.clientY - dragStartYRef.current;
    const velocity = rawDy / Math.max(1, performance.now() - dragStartTimeRef.current);
    dragStartYRef.current = null;
    if (rawDy >= 90 || (rawDy > 36 && velocity >= 0.45)) {
      dragY.set(0);
      onClose();
    } else {
      animate(dragY, 0, reduced ? { duration: 0 } : SPRING_FLUID);
    }
  };

  const filteredSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return DRAWER_SECTIONS;
    return DRAWER_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          item.label.toLowerCase().includes(query) ||
          item.desc.toLowerCase().includes(query)
      ),
    })).filter((section) => section.items.length > 0);
  }, [searchQuery]);

  if (typeof document === 'undefined') return null;

  const handleSelect = (view: AppView) => {
    setCurrentView(view);
    onClose();
  };

  const drawerContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          {/* Backdrop */}
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={reduced ? { duration: 0 } : { duration: 0.18 }}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Drawer with SPRING_FLUID slide-up */}
          <m.div
            ref={focusTrapRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="drawer-title"
            style={{ y: dragY }}
            initial={reduced ? { opacity: 1 } : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduced ? { opacity: 0 } : { y: '100%' }}
            transition={reduced ? { duration: 0 } : SPRING_FLUID}
            className="relative surface-glass bg-surface/95 rounded-t-2xl p-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-line space-y-3 max-h-[85vh] overflow-y-auto will-change-transform"
          >
            {/* Drag zone */}
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="touch-none space-y-2 pb-2 border-b border-line"
            >
              <div aria-hidden="true" className="w-10 h-1 rounded-full bg-line-input/40 mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <h3 id="drawer-title" className="font-bold text-ink-1 text-sm sm:text-base">
                    Explore &amp; Planning
                  </h3>
                  <p className="text-xs text-ink-3">All wealth, budgeting and configuration tools</p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close navigation drawer"
                  className="p-1.5 rounded-xl text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors press cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Search Field */}
            <div className="relative">
              <Search className="w-4 h-4 text-ink-3 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search views..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search views"
                className="w-full pl-9 pr-8 py-2 bg-sunken border border-line rounded-xl text-xs sm:text-sm text-ink-1 placeholder:text-ink-3 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-1 p-0.5 rounded-lg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {filteredSections.length === 0 ? (
              <div className="py-8 text-center text-ink-3 text-sm">
                No matching views
              </div>
            ) : (
              <div className="space-y-3">
                {filteredSections.map((section) => (
                  <div key={section.title || 'misc'}>
                    {section.title && (
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-3 px-1 mb-1.5">
                        {section.title}
                      </h4>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      {section.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentView === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelect(item.id)}
                            aria-label={item.label}
                            aria-current={currentView === item.id ? 'page' : undefined}
                            className={`flex items-center gap-2.5 p-2.5 rounded-2xl text-left transition-colors press ${
                              item.fullWidth ? 'col-span-2' : ''
                            } ${
                              isActive
                                ? 'bg-primary-tint text-primary border border-primary/30'
                                : 'bg-sunken text-ink-1 border border-line hover:bg-line/50'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                isActive
                                  ? 'bg-primary/20 text-primary'
                                  : 'bg-surface text-ink-2 shadow-2xs'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <span className="block text-xs font-bold leading-tight truncate">{item.label}</span>
                              <span className="block text-xs text-ink-3 leading-tight truncate mt-0.5">{item.desc}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-line flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-3">Theme</span>
              <button
                type="button"
                onClick={() => setDarkMode((prev: boolean) => !prev)}
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-sunken hover:bg-line text-xs font-semibold text-ink-2 transition-colors press"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5 text-reward" /> : <Moon className="w-3.5 h-3.5 text-ink-2" />}
                <span>{darkMode ? 'Dark Mode' : 'Light Mode'}</span>
              </button>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(drawerContent, document.body);
};
