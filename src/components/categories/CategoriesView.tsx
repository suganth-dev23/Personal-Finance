import React, { useState, useMemo } from 'react';
import { m } from 'framer-motion';
import { Plus, Edit3, Trash2, Layers } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { useCategorySpendingThisMonth } from '../../store/hooks';
import { Category } from '../../types/finance';
import { IconRenderer } from '../common/IconRenderer';
import { CategoryModal } from './CategoryModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import {
  Button,
  Card,
  Money,
  Stat,
  Progress,
  SegmentedPill,
  type SegmentedPillOption,
  StaggerGrid,
  StaggerItem,
} from '../ui';
import { SPRING_MICRO } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type CatFilter = 'all' | 'expense' | 'income';

export const CategoriesView: React.FC = () => {
  const reduced = useReducedMotion();
  const { categories, transactions, deleteCategory } = useFinanceStore(
    useShallow((s) => ({
      categories: s.categories,
      transactions: s.transactions,
      deleteCategory: s.deleteCategory,
    }))
  );
  const categorySpendingThisMonth = useCategorySpendingThisMonth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [typeFilter, setTypeFilter] = useState<CatFilter>('all');
  const { showToast } = useToast();
  const [categoryToDelete, setCategoryToDelete] = useState<{ cat: Category; message: string } | null>(null);

  const spendingMap = useMemo(
    () => new Map(categorySpendingThisMonth.map(c => [c.category.toLowerCase(), c.spent])),
    [categorySpendingThisMonth]
  );

  const maxSpend = useMemo(
    () => Math.max(1, ...categorySpendingThisMonth.map(c => c.spent)),
    [categorySpendingThisMonth]
  );

  const customCount = categories.filter(c => c.isCustom).length;
  const expenseCount = categories.filter(c => c.type === 'expense' || c.type === 'both').length;
  const incomeCount = categories.filter(c => c.type === 'income' || c.type === 'both').length;
  const topSpentCat = categorySpendingThisMonth[0];

  const filterOptions = useMemo<SegmentedPillOption<CatFilter>[]>(
    () => [
      { value: 'all', label: 'All', badge: categories.length },
      { value: 'expense', label: 'Expense', badge: expenseCount },
      { value: 'income', label: 'Income', badge: incomeCount },
    ],
    [categories.length, expenseCount, incomeCount]
  );

  const visibleCategories = useMemo(() => {
    if (typeFilter === 'all') return categories;
    return categories.filter(c => c.type === typeFilter || c.type === 'both');
  }, [categories, typeFilter]);

  const handleEdit = (cat: Category) => {
    setSelectedCategory(cat);
    setIsModalOpen(true);
  };

  const handleOpenAdd = () => {
    setSelectedCategory(null);
    setIsModalOpen(true);
  };

  const handleDeleteCategory = (cat: Category) => {
    if (!cat.isCustom) {
      showToast('warning', 'Default Category', `Default system category "${cat.name}" cannot be deleted.`);
      return;
    }

    const txCount = transactions.filter(
      t => t.category && t.category.trim().toLowerCase() === cat.name.trim().toLowerCase()
    ).length;

    const confirmMsg =
      txCount > 0
        ? `"${cat.name}" is used in ${txCount} existing transaction${txCount > 1 ? 's' : ''}. Existing transactions will be safely reassigned to "Others". Proceed with deletion?`
        : `Are you sure you want to delete custom category "${cat.name}"?`;

    setCategoryToDelete({ cat, message: confirmMsg });
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Hero Banner */}
      <Card variant="hero" padding="none" className="rounded-2xl text-ink-1 p-6 sm:p-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                <Layers className="h-4 w-4" />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                TAXONOMY &amp; EXPENSE RULES
              </span>
            </div>
            <p className="text-xs text-ink-3 mb-1">Expense Classification Directory</p>
            <div className="flex items-baseline gap-3">
              <h2 className="text-3xl sm:text-4xl font-black font-numeric tracking-tight text-ink-1">
                {categories.length}
              </h2>
              <span className="text-sm font-semibold text-ink-3">categories defined</span>
            </div>
            <p className="mt-2 text-xs text-ink-3">
              {customCount} custom user classifications • {categorySpendingThisMonth.length} active spending channels this month
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            onClick={handleOpenAdd}
            leftIcon={<Plus className="h-4 w-4 stroke-[2.5]" />}
          >
            New Category
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-line">
          <Card variant="sunken" padding="sm" className="rounded-2xl">
            <Stat label="Total System" value={`${categories.length} types`} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl">
            <Stat label="Custom User" value={`${customCount} custom`} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl">
            <Stat label="Active Spends" value={`${categorySpendingThisMonth.length} channels`} />
          </Card>
          <Card variant="sunken" padding="sm" className="rounded-2xl">
            <Stat label="Top Spend" value={topSpentCat ? `${topSpentCat.category}` : 'None'} />
          </Card>
        </div>
      </Card>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-ink-1 tracking-tight">All Categories</h3>
          <p className="text-xs text-ink-3">Manage icon graphics, palette color tags, and live monthly spend bars</p>
        </div>
        <SegmentedPill
          options={filterOptions}
          value={typeFilter}
          onChange={setTypeFilter}
          layoutId="categories-type-filter"
          size="sm"
          ariaLabel="Filter categories by type"
        />
      </div>

      {/* Staggered Tile Grid */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {visibleCategories.map((cat, idx) => {
          const spentThisMonth = spendingMap.get(cat.name.toLowerCase()) || 0;

          return (
            <StaggerItem key={cat.id} index={idx}>
              <Card
                variant="surface"
                interactive
                padding="md"
                className="group rounded-2xl flex flex-col justify-between h-full"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <m.div
                      whileHover={reduced ? undefined : { scale: 1.08 }}
                      transition={SPRING_MICRO}
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner"
                      style={{
                        backgroundColor: `${cat.color}20`,
                        color: cat.color,
                      }}
                    >
                      <IconRenderer name={cat.icon} className="w-6 h-6" />
                    </m.div>

                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => handleEdit(cat)}
                        className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-line text-ink-3 hover:bg-sunken hover:text-ink-1 transition-colors cursor-pointer"
                        title="Edit Category"
                        aria-label={`Edit ${cat.name} Category`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {cat.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-line text-ink-3 hover:text-negative hover:bg-negative-tint transition-colors cursor-pointer"
                          title="Delete Category"
                          aria-label={`Delete ${cat.name} Category`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-ink-1 text-base">{cat.name}</h3>
                      {cat.isCustom && (
                        <span className="text-[11px] uppercase font-bold px-2 py-0.5 rounded-full bg-positive-tint text-positive border border-positive/25">
                          Custom
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-ink-3 capitalize mt-0.5 font-medium">{cat.type} Category</p>
                  </div>
                </div>

                {/* Live Spend Bar + Monthly Snapshot */}
                <div className="mt-4 pt-3.5 border-t border-line space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-3 font-medium">This Month:</span>
                    <Money
                      value={spentThisMonth}
                      tone={spentThisMonth > 0 ? 'expense' : 'neutral'}
                      size="sm"
                      className="font-extrabold"
                    />
                  </div>
                  <Progress
                    value={spentThisMonth}
                    max={maxSpend}
                    tone={spentThisMonth > 0 ? 'primary' : 'positive'}
                    size="sm"
                    glow={false}
                  />
                </div>
              </Card>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      <CategoryModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialCategory={selectedCategory}
      />

      <ConfirmDialog
        isOpen={Boolean(categoryToDelete)}
        title="Delete Category"
        message={categoryToDelete?.message || ''}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (categoryToDelete) {
            deleteCategory(categoryToDelete.cat.id, 'Others');
            showToast('info', 'Category Deleted', `Category "${categoryToDelete.cat.name}" was deleted.`);
            setCategoryToDelete(null);
          }
        }}
        onCancel={() => setCategoryToDelete(null)}
      />
    </div>
  );
};
