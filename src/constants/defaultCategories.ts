import type { Category } from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-1', name: 'Food & Dining', icon: 'Utensils', color: '#f97316', type: 'expense' },
  { id: 'cat-2', name: 'Groceries', icon: 'ShoppingBag', color: '#10b981', type: 'expense' },
  { id: 'cat-3', name: 'Transport & Fuel', icon: 'Car', color: '#3b82f6', type: 'expense' },
  { id: 'cat-4', name: 'Shopping', icon: 'ShoppingCart', color: '#ec4899', type: 'expense' },
  { id: 'cat-5', name: 'Bills & Utilities', icon: 'Zap', color: '#eab308', type: 'expense' },
  { id: 'cat-6', name: 'Entertainment & OTT', icon: 'Film', color: '#8b5cf6', type: 'expense' },
  { id: 'cat-7', name: 'Health & Medical', icon: 'Activity', color: '#ef4444', type: 'expense' },
  { id: 'cat-8', name: 'Rent & Housing', icon: 'Home', color: '#06b6d4', type: 'expense' },
  { id: 'cat-9', name: 'Investments', icon: 'TrendingUp', color: '#14b8a6', type: 'expense' },
  { id: 'cat-10', name: 'Travel & Vacation', icon: 'Plane', color: '#6366f1', type: 'expense' },
  { id: 'cat-11', name: 'Salary & Income', icon: 'Briefcase', color: '#22c55e', type: 'income' },
  { id: 'cat-12', name: 'Freelance & Bonus', icon: 'Sparkles', color: '#a855f7', type: 'income' },
  { id: 'cat-13', name: 'Cashback & Refunds', icon: 'Gift', color: '#f59e0b', type: 'income' },
  { id: 'cat-14', name: 'Others', icon: 'MoreHorizontal', color: '#64748b', type: 'both' },
];
