import React from 'react';
import { Trash2 } from 'lucide-react';
import { Button, Card } from '../../ui';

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
    if (selectedCount === 0) return null;

    return (
      <Card
        variant="surface"
        padding="md"
        className="rounded-2xl flex items-center justify-between border-line shadow-xl shadow-black/10 transition-colors duration-200"
      >
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-primary-tint text-reward border border-primary/20">
            {selectedCount} transaction{selectedCount > 1 ? 's' : ''} selected
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onDeselectAll}>
            Deselect All
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={onBulkDelete}
            leftIcon={<Trash2 className="w-3.5 h-3.5" />}
          >
            Delete Selected
          </Button>
        </div>
      </Card>
    );
  }
);
TransactionBulkToolbar.displayName = 'TransactionBulkToolbar';
