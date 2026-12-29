import { Contact, SettlementRecord, SplitEntry, Transaction } from '../../types/finance';
import { roundCurrency } from '../../utils/currency';

export type PeopleFilterType = 'all' | 'they_owe_me' | 'i_owe_them' | 'settled';
export type PeopleTab = 'contacts' | 'history';

export interface ContactSplitEntry {
  tx: Transaction;
  split: SplitEntry;
}

export interface UnassignedTotals {
  owedToMe: number;
  iOwe: number;
  net: number;
}

export interface ContactLedgerIndex {
  splitsByContactId: Map<string, ContactSplitEntry[]>;
  settlementsByContactId: Map<string, SettlementRecord[]>;
  settlementBySourceKey: Map<string, SettlementRecord>;
  unassignedSplits: ContactSplitEntry[];
}

export const EMPTY_SPLIT_ENTRIES: ContactSplitEntry[] = [];
export const EMPTY_SETTLEMENTS: SettlementRecord[] = [];

export function getSplitSourceKey(txId: string, splitId: string): string {
  return `${txId}::${splitId}`;
}

export function buildContactLedgerIndex(
  transactions: Transaction[],
  settlements: SettlementRecord[],
  contactIdsSet: Set<string>
): ContactLedgerIndex {
  const splitsByContactId = new Map<string, ContactSplitEntry[]>();
  const unassignedSplits: ContactSplitEntry[] = [];

  transactions.forEach(tx => {
    if (!tx.splitWith || !Array.isArray(tx.splitWith)) return;
    tx.splitWith.forEach(split => {
      if (!split.contactId || !contactIdsSet.has(split.contactId)) {
        unassignedSplits.push({ tx, split });
        return;
      }
      const existing = splitsByContactId.get(split.contactId);
      if (existing) {
        existing.push({ tx, split });
      } else {
        splitsByContactId.set(split.contactId, [{ tx, split }]);
      }
    });
  });

  // Sort unassigned splits descending by transaction date
  unassignedSplits.sort((a, b) => (b.tx.date || '').localeCompare(a.tx.date || ''));

  const settlementsByContactId = new Map<string, SettlementRecord[]>();
  const settlementBySourceKey = new Map<string, SettlementRecord>();

  settlements.forEach(settlement => {
    const existing = settlementsByContactId.get(settlement.contactId);
    if (existing) {
      existing.push(settlement);
    } else {
      settlementsByContactId.set(settlement.contactId, [settlement]);
    }
    if (settlement.sourceTransactionId && settlement.sourceSplitEntryId) {
      const key = getSplitSourceKey(settlement.sourceTransactionId, settlement.sourceSplitEntryId);
      if (!settlementBySourceKey.has(key)) {
        settlementBySourceKey.set(key, settlement);
      }
    }
  });

  return {
    splitsByContactId,
    settlementsByContactId,
    settlementBySourceKey,
    unassignedSplits,
  };
}

export function splitContactsByBalance(
  contacts: Contact[],
  balanceMap: Map<string, number>
): { activeContacts: Contact[]; settledContacts: Contact[] } {
  const active: Contact[] = [];
  const settled: Contact[] = [];

  contacts.forEach(c => {
    const bal = balanceMap.get(c.id) || 0;
    if (Math.abs(bal) > 0.01) {
      active.push(c);
    } else {
      settled.push(c);
    }
  });

  // Sort active by absolute balance descending
  active.sort((a, b) => {
    const balA = Math.abs(balanceMap.get(a.id) || 0);
    const balB = Math.abs(balanceMap.get(b.id) || 0);
    return balB - balA;
  });

  return { activeContacts: active, settledContacts: settled };
}

export function filterActiveContacts(
  activeContacts: Contact[],
  balanceMap: Map<string, number>,
  query: string,
  filterType: PeopleFilterType
): Contact[] {
  const normalizedQuery = query.toLowerCase();
  return activeContacts.filter(c => {
    const bal = balanceMap.get(c.id) || 0;
    const matchesSearch =
      c.name.toLowerCase().includes(normalizedQuery) ||
      Boolean(c.notes && c.notes.toLowerCase().includes(normalizedQuery));

    if (!matchesSearch) return false;
    if (filterType === 'they_owe_me') return bal > 0;
    if (filterType === 'i_owe_them') return bal < 0;
    if (filterType === 'settled') return false;
    return true;
  });
}

export function filterSettledContacts(
  settledContacts: Contact[],
  query: string,
  filterType: PeopleFilterType
): Contact[] {
  const normalizedQuery = query.toLowerCase();
  return settledContacts.filter(c => {
    const matchesSearch =
      c.name.toLowerCase().includes(normalizedQuery) ||
      Boolean(c.notes && c.notes.toLowerCase().includes(normalizedQuery));
    if (!matchesSearch) return false;
    if (filterType === 'they_owe_me' || filterType === 'i_owe_them') return false;
    return true;
  });
}

export function computeUnassignedTotals(unassignedSplits: ContactSplitEntry[]): UnassignedTotals {
  let owedToMe = 0;
  let iOwe = 0;
  unassignedSplits.forEach(({ split }) => {
    const settledAmt = split.settled
      ? (split.settledAmount !== undefined ? split.settledAmount : split.amount)
      : (split.settledAmount || 0);
    const remaining = Math.max(0, split.amount - settledAmt);
    if (remaining > 0) {
      if (split.direction === 'they_owe_me') {
        owedToMe += remaining;
      } else {
        iOwe += remaining;
      }
    }
  });
  return {
    owedToMe: roundCurrency(owedToMe),
    iOwe: roundCurrency(iOwe),
    net: roundCurrency(owedToMe - iOwe),
  };
}

export function filterUnassignedSplits(
  unassignedSplits: ContactSplitEntry[],
  query: string,
  filterType: PeopleFilterType
): ContactSplitEntry[] {
  const normalizedQuery = query.toLowerCase();
  return unassignedSplits.filter(({ tx, split }) => {
    const label = (split.label || 'Unnamed Person').toLowerCase();
    const desc = tx.description.toLowerCase();
    const matchesSearch =
      label.includes(normalizedQuery) || desc.includes(normalizedQuery);
    if (!matchesSearch) return false;

    if (filterType === 'they_owe_me') return !split.settled && split.direction === 'they_owe_me';
    if (filterType === 'i_owe_them') return !split.settled && split.direction === 'i_owe_them';
    if (filterType === 'settled') return Boolean(split.settled);
    return true;
  });
}

export function findSingleMatchingSettlementTransaction(
  tx: Transaction,
  split: SplitEntry,
  transactions: Transaction[],
  settlements: SettlementRecord[]
): Transaction | null {
  const targetType = split.direction === 'they_owe_me' ? 'credit' : 'debit';
  const targetAmount = split.amount;
  const splitDateMs = new Date(tx.date).getTime();
  const alreadyLinkedTxIds = new Set(
    settlements.map(s => s.linkedTransactionId).filter(Boolean)
  );

  const matches = transactions.filter(t => {
    if (t.id === tx.id) return false;
    if (t.type !== targetType) return false;
    if (alreadyLinkedTxIds.has(t.id)) return false;
    if (Math.abs(t.amount - targetAmount) > 0.01) return false;

    // Date proximity within 7 days
    const txDateMs = new Date(t.date).getTime();
    const diffDays = Math.abs(txDateMs - splitDateMs) / (1000 * 60 * 60 * 24);
    return diffDays <= 7;
  });

  return matches.length === 1 ? matches[0] : null;
}
