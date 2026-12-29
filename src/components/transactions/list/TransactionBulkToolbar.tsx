import React from 'react';
import { AnimatePresence, m } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { Button } from '../../ui';
import { SPRING_FLUID } from '../../../lib/motion-tokens';
import { useReducedMotion } from '../../../hooks/useReducedMotion';

export interface TransactionBulkToolbarProps {
  selectedCount: number;
  onDeselectAll: () => void;
  onBulkDelete: () => void;
}

export const TransactionBulkToolbar: React.FC<TransactionBulkToolbarProps> = React.memo(
  function TransactionBulkToolbar({
    selectedCount,
    onDeselectAll,
    onBulkDelete,
  }) {
    const reduced = useReducedMotion();

    return (
      <AnimatePresence>
        {selectedCount > 0 && (
          <m.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.96 }}
            transition={reduced ? { duration: 0 } : SPRING_FLUID}
            role="region"
            aria-label="Bulk transaction actions"
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 surface-glass border border-line rounded-full px-4 py-2 flex items-center gap-3 max-w-[calc(100vw-2rem)]"
          >
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-primary-tint text-primary whitespace-nowrap">
              {selectedCount} selected
            </span>

            <Button
              variant="danger"
              size="sm"
              onClick={onBulkDelete}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
              className="!min-h-[36px] !h-9 !rounded-full !px-3.5"
            >
              Delete
            </Button>

            <button
              type="button"
              onClick={onDeselectAll}
              aria-label="Deselect all"
              className="p-2 rounded-full text-ink-3 hover:text-ink-1 hover:bg-sunken transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </m.div>
        )}
      </AnimatePresence>
    );
  }
);
TransactionBulkToolbar.displayName = 'TransactionBulkToolbar';
