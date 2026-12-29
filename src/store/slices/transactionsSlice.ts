import type { StateCreator } from 'zustand';
import { SettlementRecord, SyncableStoreName, Transaction } from '../../types/finance';
import { generateId } from '../../utils/id';
import { getMonthKey, todayLocal } from '../../utils/date';
import { addTombstone, removeTombstones } from '../../utils/db';
import { emitFinanceEvent, flushPendingSync } from '../persistence';
import { buildTransactionsByMonthIndex } from '../selectors';
import type { DeleteTransactionSnapshot, FinanceStore, TransactionsSlice } from '../types';

function insertIntoMonthIndex(
  index: Map<string, Transaction[]>,
  tx: Transaction
): Map<string, Transaction[]> {
  const mk = getMonthKey(tx.date);
  if (!mk) return index;
  const next = new Map(index);
  const existing = next.get(mk);
  next.set(mk, existing ? [tx, ...existing] : [tx]);
  return next;
}

function removeFromMonthIndex(
  index: Map<string, Transaction[]>,
  tx: Transaction
): Map<string, Transaction[]> {
  const mk = getMonthKey(tx.date);
  if (!mk) return index;
  const existing = index.get(mk);
  if (!existing) return index;
  const next = new Map(index);
  const filtered = existing.filter((t) => t.id !== tx.id);
  if (filtered.length > 0) next.set(mk, filtered);
  else next.delete(mk);
  return next;
}

function updateInMonthIndex(
  index: Map<string, Transaction[]>,
  prevTx: Transaction,
  nextTx: Transaction
): Map<string, Transaction[]> {
  const prevMk = getMonthKey(prevTx.date);
  const nextMk = getMonthKey(nextTx.date);
  if (prevMk === nextMk) {
    if (!nextMk) return index;
    const existing = index.get(nextMk);
    if (!existing) return index;
    const next = new Map(index);
    next.set(
      nextMk,
      existing.map((t) => (t.id === nextTx.id ? nextTx : t))
    );
    return next;
  }
  return insertIntoMonthIndex(removeFromMonthIndex(index, prevTx), nextTx);
}

function detachSettlementsForDeletedIds(
  settlements: SettlementRecord[],
  deletedIds: Set<string>,
  now: string
): SettlementRecord[] {
  const updatedSettlements: SettlementRecord[] = [];
  for (const s of settlements) {
    if (s.reconciledSplits && s.reconciledSplits.length > 0) {
      const remainingSplits = s.reconciledSplits.filter((r) => !deletedIds.has(r.transactionId));
      const hasSplitChanged = remainingSplits.length !== s.reconciledSplits.length;
      const hasLinkedChanged = Boolean(s.linkedTransactionId && deletedIds.has(s.linkedTransactionId));
      const hasSourceChanged = Boolean(s.sourceTransactionId && deletedIds.has(s.sourceTransactionId));

      if (hasSplitChanged || hasLinkedChanged || hasSourceChanged) {
        updatedSettlements.push({
          ...s,
          sourceTransactionId: hasSourceChanged
            ? remainingSplits[0]?.transactionId || undefined
            : s.sourceTransactionId,
          sourceSplitEntryId: hasSourceChanged
            ? remainingSplits[0]?.splitEntryId || undefined
            : s.sourceSplitEntryId,
          linkedTransactionId: hasLinkedChanged ? undefined : s.linkedTransactionId,
          reconciledSplits: remainingSplits.length > 0 ? remainingSplits : undefined,
          updatedAt: now,
        });
      } else {
        updatedSettlements.push(s);
      }
      continue;
    }

    const sourceMatches = Boolean(s.sourceTransactionId && deletedIds.has(s.sourceTransactionId));
    const linkedMatches = Boolean(s.linkedTransactionId && deletedIds.has(s.linkedTransactionId));
    if (sourceMatches || linkedMatches) {
      if (sourceMatches && (!s.linkedTransactionId || linkedMatches)) {
        void addTombstone('settlements', s.id);
        continue;
      }
      updatedSettlements.push({
        ...s,
        sourceTransactionId: sourceMatches ? undefined : s.sourceTransactionId,
        sourceSplitEntryId: sourceMatches ? undefined : s.sourceSplitEntryId,
        linkedTransactionId: linkedMatches ? undefined : s.linkedTransactionId,
        updatedAt: now,
      });
      continue;
    }

    updatedSettlements.push(s);
  }
  return updatedSettlements;
}

export const createTransactionsSlice: StateCreator<FinanceStore, [], [], TransactionsSlice> = (
  set,
  get
) => ({
  transactions: [],
  byMonth: new Map(),

  getTransactionsByMonth: (monthKey) => get().byMonth.get(monthKey) ?? [],

  addTransaction: (txData, options) => {
    const now = new Date().toISOString();
    const newTx: Transaction = {
      ...txData,
      id: generateId('tx'),
      createdAt: now,
      updatedAt: now,
    };

    const state = get();
    const nextTransactions = [newTx, ...state.transactions];
    const nextByMonth = insertIntoMonthIndex(state.byMonth, newTx);

    let nextSettlements = state.settlements;
    if (newTx.splitWith && Array.isArray(newTx.splitWith)) {
      const createdSettlements: SettlementRecord[] = [];
      for (const entry of newTx.splitWith) {
        if (entry.settled && entry.contactId) {
          const splitAmt =
            entry.settledAmount !== undefined && entry.settledAmount > 0
              ? entry.settledAmount
              : entry.amount;
          createdSettlements.push({
            id: generateId('set'),
            contactId: entry.contactId,
            date: newTx.date,
            amount: splitAmt,
            note: `Settled with "${newTx.description}"`,
            createdAt: now,
            updatedAt: now,
            sourceTransactionId: newTx.id,
            sourceSplitEntryId: entry.id,
            direction: entry.direction,
            linkedTransactionId: entry.linkedTransactionId,
          });
        }
      }
      if (createdSettlements.length > 0) {
        nextSettlements = [...createdSettlements, ...state.settlements];
      }
    }

    set({ transactions: nextTransactions, byMonth: nextByMonth, settlements: nextSettlements });
    flushPendingSync();
    if (!options?.silent) {
      emitFinanceEvent({ type: 'transaction_added', tx: newTx });
    }
    return newTx;
  },

  addMultipleTransactions: (txsData) => {
    const timestamp = Date.now();
    const now = new Date().toISOString();
    const newTxs: Transaction[] = txsData.map((t, idx) => ({
      ...t,
      id: `tx-${timestamp}-${idx}-${Math.random().toString(36).substring(2, 5)}`,
      createdAt: now,
      updatedAt: now,
    }));
    const nextTransactions = [...newTxs, ...get().transactions];
    set({
      transactions: nextTransactions,
      byMonth: buildTransactionsByMonthIndex(nextTransactions),
    });
    flushPendingSync();
  },

  updateTransaction: (id, updated) => {
    const state = get();
    const prevTx = state.transactions.find((t) => t.id === id);
    if (!prevTx) return;
    const now = new Date().toISOString();
    const nextTx: Transaction = { ...prevTx, ...updated, updatedAt: now };

    const nextTransactions = state.transactions.map((t) => (t.id === id ? nextTx : t));
    const nextByMonth = updateInMonthIndex(state.byMonth, prevTx, nextTx);

    let nextSettlements = state.settlements;
    if (updated.splitWith && Array.isArray(updated.splitWith)) {
      const txDesc = updated.description || nextTx.description || 'transaction';
      const txDate = updated.date || nextTx.date || todayLocal();
      let settlementsChanged = false;
      const working = [...state.settlements];

      updated.splitWith.forEach((entry) => {
        const existingIdx = working.findIndex(
          (s) => s.sourceTransactionId === id && s.sourceSplitEntryId === entry.id
        );
        if (entry.settled && entry.contactId) {
          const splitAmt =
            entry.settledAmount !== undefined && entry.settledAmount > 0
              ? entry.settledAmount
              : entry.amount;
          if (existingIdx >= 0) {
            const oldS = working[existingIdx];
            if (
              oldS.amount !== splitAmt ||
              oldS.contactId !== entry.contactId ||
              oldS.direction !== entry.direction
            ) {
              working[existingIdx] = {
                ...oldS,
                contactId: entry.contactId,
                amount: splitAmt,
                direction: entry.direction,
                updatedAt: now,
              };
              settlementsChanged = true;
            }
          } else {
            working.unshift({
              id: generateId('set'),
              contactId: entry.contactId,
              date: txDate,
              amount: splitAmt,
              note: `Settled with "${txDesc}"`,
              createdAt: now,
              updatedAt: now,
              sourceTransactionId: id,
              sourceSplitEntryId: entry.id,
              direction: entry.direction,
              linkedTransactionId: entry.linkedTransactionId,
            });
            settlementsChanged = true;
          }
        } else if (!entry.settled && existingIdx >= 0) {
          void addTombstone('settlements', working[existingIdx].id);
          working.splice(existingIdx, 1);
          settlementsChanged = true;
        }
      });

      if (settlementsChanged) nextSettlements = working;
    }

    set({ transactions: nextTransactions, byMonth: nextByMonth, settlements: nextSettlements });
    flushPendingSync();
  },

  deleteTransaction: (id) => {
    const state = get();
    const target = state.transactions.find((t) => t.id === id);
    void addTombstone('transactions', id);
    const nextTransactions = state.transactions.filter((t) => t.id !== id);
    const nextByMonth = target ? removeFromMonthIndex(state.byMonth, target) : state.byMonth;
    const nextSettlements = detachSettlementsForDeletedIds(
      state.settlements,
      new Set([id]),
      new Date().toISOString()
    );
    set({ transactions: nextTransactions, byMonth: nextByMonth, settlements: nextSettlements });
    flushPendingSync();
    emitFinanceEvent({ type: 'transaction_deleted', count: 1 });
  },

  deleteMultipleTransactions: (ids) => {
    ids.forEach((id) => {
      void addTombstone('transactions', id);
    });
    const deletedSet = new Set(ids);
    const state = get();
    const nextTransactions = state.transactions.filter((t) => !deletedSet.has(t.id));
    const nextSettlements = detachSettlementsForDeletedIds(
      state.settlements,
      deletedSet,
      new Date().toISOString()
    );
    set({
      transactions: nextTransactions,
      byMonth: buildTransactionsByMonthIndex(nextTransactions),
      settlements: nextSettlements,
    });
    flushPendingSync();
    emitFinanceEvent({ type: 'transaction_deleted', count: ids.length });
  },

  captureDeleteSnapshot: (id) => {
    const state = get();
    const tx = state.transactions.find((t) => t.id === id);
    if (!tx) return null;

    const affectedSettlements: SettlementRecord[] = [];
    const tombstoneIds: Array<{ store: SyncableStoreName; id: string }> = [
      { store: 'transactions', id },
    ];

    state.settlements.forEach((s) => {
      const isLinked = s.linkedTransactionId === id;
      const isSource = s.sourceTransactionId === id;
      const hasReconciled = Boolean(
        s.reconciledSplits && s.reconciledSplits.some((r) => r.transactionId === id)
      );
      if (isLinked || isSource || hasReconciled) {
        affectedSettlements.push(JSON.parse(JSON.stringify(s)) as SettlementRecord);
        if (s.reconciledSplits && s.reconciledSplits.length > 0) {
          const remaining = s.reconciledSplits.filter((r) => r.transactionId !== id);
          if (remaining.length === 0 && (isSource || !s.sourceTransactionId)) {
            tombstoneIds.push({ store: 'settlements', id: s.id });
          }
        } else if (isSource) {
          tombstoneIds.push({ store: 'settlements', id: s.id });
        }
      }
    });

    const snapshot: DeleteTransactionSnapshot = {
      transaction: JSON.parse(JSON.stringify(tx)) as Transaction,
      settlements: affectedSettlements,
      tombstoneIds,
      tombstones: tombstoneIds,
    };
    return snapshot;
  },

  restoreTransactions: (snapshots) => {
    if (!snapshots || snapshots.length === 0) return;
    const state = get();
    const currentTxMap = new Map(state.transactions.map((t) => [t.id, t]));
    const txsToRestore: Transaction[] = [];

    snapshots.forEach((s) => {
      if (s?.transaction?.id && !currentTxMap.has(s.transaction.id)) {
        txsToRestore.push(s.transaction);
        currentTxMap.set(s.transaction.id, s.transaction);
      }
    });

    const nextTransactions =
      txsToRestore.length > 0 ? [...txsToRestore, ...state.transactions] : state.transactions;

    const settlementMap = new Map(state.settlements.map((s) => [s.id, s]));
    let settlementsChanged = false;
    snapshots.forEach((s) => {
      if (Array.isArray(s.settlements)) {
        s.settlements.forEach((rec) => {
          if (rec?.id) {
            settlementMap.set(rec.id, rec);
            settlementsChanged = true;
          }
        });
      }
    });

    const allTombstones: Array<{ store: SyncableStoreName; id: string }> = [];
    const seenKeys = new Set<string>();
    snapshots.forEach((s) => {
      const list = s.tombstoneIds || s.tombstones;
      if (Array.isArray(list)) {
        list.forEach((t) => {
          const key = typeof t === 'string' ? t : `${t.store}:${t.id}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            allTombstones.push(typeof t === 'string' ? { store: 'transactions', id: t } : t);
          }
        });
      }
    });

    if (allTombstones.length > 0) {
      removeTombstones(allTombstones).catch((err: unknown) => {
        console.error('[FinanceStore] Error removing tombstones during undo:', err);
      });
    }

    set({
      transactions: nextTransactions,
      byMonth:
        txsToRestore.length > 0 ? buildTransactionsByMonthIndex(nextTransactions) : state.byMonth,
      settlements: settlementsChanged ? Array.from(settlementMap.values()) : state.settlements,
    });
    flushPendingSync();
  },
});
