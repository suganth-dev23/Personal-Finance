import { Contact, Transaction } from '../../../types/finance';
import { escapeCsvField } from '../../../utils/csv';
import {
  getCurrentMonthYear,
  getMonthKey,
  getMonthName,
  getPreviousMonthKey,
} from '../../../utils/date';
import {
  GroupByMode,
  TransactionFilters,
  TransactionGroup,
  VirtualTransactionEntry,
} from './types';

export function filterAndSortTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
  searchQuery: string,
  contactMap: Map<string, Contact>
): Transaction[] {
  const {
    year: currentYear,
    month: currentMonth,
    key: currentMonthKey,
  } = getCurrentMonthYear();
  const lastMonthKey = getPreviousMonthKey();
  const searchLower = searchQuery.trim().toLowerCase();

  return transactions
    .filter(tx => {
      // 1. Search filter (includes description, person, category, referenceId, amount, splits, tags)
      if (searchLower) {
        const matchesDesc = tx.description.toLowerCase().includes(searchLower);
        const matchesPerson = tx.person?.toLowerCase().includes(searchLower);
        const matchesCat = tx.category.toLowerCase().includes(searchLower);
        const matchesRef = tx.referenceId?.toLowerCase().includes(searchLower);
        const cleanedSearch = searchLower.replace(/[^0-9.]/g, '');
        const matchesAmount =
          tx.amount.toString().includes(searchLower) ||
          (cleanedSearch.length > 0 && tx.amount.toString().includes(cleanedSearch));
        const matchesSplits = tx.splitWith?.some(s => {
          const contactName = s.contactId ? contactMap.get(s.contactId)?.name : s.label;
          return (
            contactName?.toLowerCase().includes(searchLower) ||
            s.label?.toLowerCase().includes(searchLower)
          );
        });
        const matchesTags = tx.tags?.some(tag => tag.toLowerCase().includes(searchLower));
        if (
          !matchesDesc &&
          !matchesPerson &&
          !matchesCat &&
          !matchesRef &&
          !matchesAmount &&
          !matchesSplits &&
          !matchesTags
        ) {
          return false;
        }
      }

      // 2. Person filter
      if (filters.selectedPerson === 'none') {
        if (tx.person && tx.person.trim()) return false;
      } else if (filters.selectedPerson !== 'all') {
        if (tx.person?.toLowerCase() !== filters.selectedPerson.toLowerCase()) {
          return false;
        }
      }

      // 3. Category filter
      if (
        filters.selectedCategory !== 'all' &&
        tx.category.toLowerCase() !== filters.selectedCategory.toLowerCase()
      ) {
        return false;
      }

      // 4. Type filter
      if (filters.selectedType !== 'all' && tx.type !== filters.selectedType) {
        return false;
      }

      // 5. Payment Method filter
      if (filters.selectedMethod === 'cards') {
        if (tx.paymentMethod !== 'Credit Card' && tx.paymentMethod !== 'Debit Card') {
          return false;
        }
      } else if (
        filters.selectedMethod !== 'all' &&
        tx.paymentMethod !== filters.selectedMethod
      ) {
        return false;
      }

      // 6. Source filter
      if (filters.selectedSource !== 'all' && tx.source !== filters.selectedSource) {
        return false;
      }

      // 7. Date Range filter
      if (filters.dateRange === 'this_month') {
        if (!tx.date || !tx.date.startsWith(currentMonthKey)) return false;
      } else if (filters.dateRange === 'last_month') {
        if (!tx.date || !tx.date.startsWith(lastMonthKey)) return false;
      } else if (filters.dateRange === 'last_3_months') {
        let startM = currentMonth - 2;
        let startY = currentYear;
        if (startM < 0) {
          startM += 12;
          startY -= 1;
        }
        const threeMonthsAgoKey = `${startY}-${String(startM + 1).padStart(2, '0')}-01`;
        const currentMonthEndKey = `${currentMonthKey}-31`;
        if (!tx.date || tx.date < threeMonthsAgoKey || tx.date > currentMonthEndKey) {
          return false;
        }
      } else if (filters.dateRange === 'custom') {
        if (filters.customStartDate && (!tx.date || tx.date < filters.customStartDate)) {
          return false;
        }
        if (filters.customEndDate && (!tx.date || tx.date > filters.customEndDate)) {
          return false;
        }
      }

      return true;
    })
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

export function groupTransactions(
  filteredTransactions: Transaction[],
  groupBy: GroupByMode,
  filteredIncome: number,
  filteredExpense: number,
  filteredNet: number
): TransactionGroup[] {
  if (groupBy === 'none') {
    return [
      {
        groupKey: 'All',
        title: 'All Transactions',
        items: filteredTransactions,
        groupIn: filteredIncome,
        groupOut: filteredExpense,
        groupNet: filteredNet,
      },
    ];
  }

  const map: Record<string, Transaction[]> = {};
  filteredTransactions.forEach(t => {
    const key =
      groupBy === 'month'
        ? getMonthKey(t.date) || 'Unknown'
        : t.date
        ? t.date.substring(0, 4)
        : 'Unknown';
    if (!map[key]) map[key] = [];
    map[key].push(t);
  });

  return Object.entries(map).map(([key, items]) => {
    const title = groupBy === 'month' ? getMonthName(key) : `Year ${key}`;
    const groupIn = items.filter(t => t.type === 'credit').reduce((a, b) => a + b.amount, 0);
    const groupOut = items.filter(t => t.type === 'debit').reduce((a, b) => a + b.amount, 0);

    return {
      groupKey: key,
      title,
      items,
      groupIn,
      groupOut,
      groupNet: groupIn - groupOut,
    };
  });
}

export function flattenTransactionGroups(
  groups: TransactionGroup[]
): VirtualTransactionEntry[] {
  const entries: VirtualTransactionEntry[] = [];
  for (const group of groups) {
    if (group.items.length === 0) continue;
    entries.push({
      kind: 'header',
      key: `header-${group.groupKey}`,
      groupKey: group.groupKey,
      title: group.title,
      count: group.items.length,
      groupIn: group.groupIn,
      groupOut: group.groupOut,
    });
    group.items.forEach((tx, indexInGroup) => {
      entries.push({
        kind: 'tx',
        key: tx.id,
        tx,
        indexInGroup,
      });
    });
  }
  return entries;
}

export function buildTransactionsCsv(transactions: Transaction[]): string {
  const headers = [
    'Date',
    'Type',
    'Amount (INR)',
    'Description',
    'Person',
    'Category',
    'Payment Method',
    'Reference ID',
    'Source',
  ];

  const rows = transactions.map(t => [
    escapeCsvField(t.date, false),
    escapeCsvField(t.type, false),
    escapeCsvField(t.amount.toFixed(2), false),
    escapeCsvField(t.description, true),
    escapeCsvField(t.person || '—', true),
    escapeCsvField(t.category, true),
    escapeCsvField(t.paymentMethod, true),
    escapeCsvField(t.referenceId || '—', true),
    escapeCsvField(t.source, true),
  ]);

  return [headers.join(','), ...rows.map(e => e.join(','))].join('\r\n');
}
