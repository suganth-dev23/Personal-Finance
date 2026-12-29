import { Transaction, TransactionType } from '../../../types/finance';

export type GroupByMode = 'none' | 'month' | 'year';

export type DateRangeMode =
  | 'all'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'custom';

export interface TransactionFilters {
  selectedPerson: string;
  selectedCategory: string;
  selectedType: 'all' | TransactionType;
  selectedMethod: string;
  selectedSource: string;
  dateRange: DateRangeMode;
  customStartDate: string;
  customEndDate: string;
  groupBy: GroupByMode;
}

export interface TransactionGroup {
  groupKey: string;
  title: string;
  items: Transaction[];
  groupIn: number;
  groupOut: number;
  groupNet: number;
}

export type VirtualTransactionEntry =
  | {
      kind: 'header';
      key: string;
      groupKey: string;
      title: string;
      count: number;
      groupIn: number;
      groupOut: number;
    }
  | {
      kind: 'tx';
      key: string;
      tx: Transaction;
      indexInGroup: number;
    };

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilters = {
  selectedPerson: 'all',
  selectedCategory: 'all',
  selectedType: 'all',
  selectedMethod: 'all',
  selectedSource: 'all',
  dateRange: 'all',
  customStartDate: '',
  customEndDate: '',
  groupBy: 'none',
};
