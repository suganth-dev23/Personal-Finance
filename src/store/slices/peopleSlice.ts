import type { StateCreator } from 'zustand';
import { Contact, OwedDirection, SettlementRecord } from '../../types/finance';
import { generateId } from '../../utils/id';
import { todayLocal } from '../../utils/date';
import { roundCurrency } from '../../utils/currency';
import { addTombstone } from '../../utils/db';
import { emitFinanceEvent, flushPendingSync } from '../persistence';
import { buildTransactionsByMonthIndex } from '../selectors';
import type { FinanceStore, PeopleSlice } from '../types';

export const createPeopleSlice: StateCreator<FinanceStore, [], [], PeopleSlice> = (set, get) => ({
  contacts: [],
  settlements: [],

  addContact: (contactData) => {
    const now = new Date().toISOString();
    const newContact: Contact = {
      ...contactData,
      id: generateId('contact'),
      createdAt: now,
      updatedAt: now,
    };
    set({ contacts: [...get().contacts, newContact] });
    flushPendingSync();
    return newContact;
  },

  updateContact: (id, updated) => {
    const now = new Date().toISOString();
    set({
      contacts: get().contacts.map((c) => (c.id === id ? { ...c, ...updated, updatedAt: now } : c)),
    });
    flushPendingSync();
  },

  deleteContact: (id) => {
    void addTombstone('contacts', id);
    const state = get();
    const tiedSettlements = state.settlements.filter((s) => s.contactId === id);
    tiedSettlements.forEach((s) => {
      void addTombstone('settlements', s.id);
    });
    const now = new Date().toISOString();
    const nextTransactions = state.transactions.map((t) => {
      if (!t.splitWith || !Array.isArray(t.splitWith)) return t;
      const updatedSplits = t.splitWith.map((s) =>
        s.contactId === id
          ? { ...s, contactId: undefined, label: s.label || 'Former Contact' }
          : s
      );
      return { ...t, splitWith: updatedSplits, updatedAt: now };
    });

    set({
      contacts: state.contacts.filter((c) => c.id !== id),
      settlements: state.settlements.filter((s) => s.contactId !== id),
      transactions: nextTransactions,
      byMonth: buildTransactionsByMonthIndex(nextTransactions),
    });
    flushPendingSync();
  },

  recordSettlement: (
    contactId,
    amount,
    note,
    date,
    sourceTransactionId,
    sourceSplitEntryId,
    linkedTransactionId,
    direction
  ) => {
    const now = new Date().toISOString();
    const resolvedDirection: OwedDirection = direction || 'they_owe_me';
    const reconciledSplits: Array<{ transactionId: string; splitEntryId: string; amount: number }> =
      [];
    const state = get();
    let nextTransactions = state.transactions;
    let txsChanged = false;

    if (!sourceTransactionId && amount > 0) {
      let remaining = amount;
      let firstTxId: string | undefined;
      let firstSplitId: string | undefined;

      nextTransactions = state.transactions.map((t) => {
        if (!t.splitWith || !Array.isArray(t.splitWith) || remaining <= 0) return t;
        let txModified = false;
        const updatedSplits = t.splitWith.map((entry) => {
          if (
            entry.contactId === contactId &&
            entry.direction === resolvedDirection &&
            !entry.settled &&
            remaining > 0
          ) {
            const currentSettled = entry.settledAmount || 0;
            const openAmt = Math.max(0, entry.amount - currentSettled);
            if (openAmt > 0) {
              const allocation = roundCurrency(Math.min(openAmt, remaining));
              const newSettledAmt = roundCurrency(currentSettled + allocation);
              const isFull = newSettledAmt >= entry.amount - 0.01;
              remaining = Math.max(0, roundCurrency(remaining - allocation));
              txModified = true;
              reconciledSplits.push({
                transactionId: t.id,
                splitEntryId: entry.id,
                amount: allocation,
              });
              if (!firstTxId) {
                firstTxId = t.id;
                firstSplitId = entry.id;
              }
              return {
                ...entry,
                settled: isFull,
                settledAmount: Number(newSettledAmt.toFixed(2)),
                linkedTransactionId: linkedTransactionId || entry.linkedTransactionId,
              };
            }
          }
          return entry;
        });
        if (txModified) txsChanged = true;
        return txModified ? { ...t, splitWith: updatedSplits, updatedAt: now } : t;
      });

      if (firstTxId) {
        sourceTransactionId = firstTxId;
        sourceSplitEntryId = firstSplitId;
      }
    }

    const newSettlement: SettlementRecord = {
      id: generateId('set'),
      contactId,
      amount,
      date: date || todayLocal(),
      note: note || 'Settlement payment',
      createdAt: now,
      updatedAt: now,
      sourceTransactionId,
      sourceSplitEntryId,
      linkedTransactionId,
      direction: resolvedDirection,
      reconciledSplits: reconciledSplits.length > 0 ? reconciledSplits : undefined,
    };

    set({
      transactions: nextTransactions,
      byMonth: txsChanged ? buildTransactionsByMonthIndex(nextTransactions) : state.byMonth,
      settlements: [newSettlement, ...state.settlements],
    });
    flushPendingSync();

    const contact = state.contacts.find((c) => c.id === contactId);
    emitFinanceEvent({
      type: 'settlement_recorded',
      contactName: contact ? contact.name : 'Contact',
      amount,
      allSettled: false,
    });
    return newSettlement;
  },

  deleteSettlement: (id) => {
    void addTombstone('settlements', id);
    const state = get();
    const target = state.settlements.find((s) => s.id === id);
    const nextSettlements = state.settlements.filter((s) => s.id !== id);
    const now = new Date().toISOString();
    let nextTransactions = state.transactions;
    let txsChanged = false;

    if (target?.reconciledSplits && target.reconciledSplits.length > 0) {
      const splitLookup = new Map<string, number>();
      target.reconciledSplits.forEach((r) => {
        splitLookup.set(`${r.transactionId}:${r.splitEntryId}`, r.amount);
      });

      nextTransactions = state.transactions.map((t) => {
        if (!t.splitWith || !Array.isArray(t.splitWith)) return t;
        let txModified = false;
        const updatedSplits = t.splitWith.map((s) => {
          const key = `${t.id}:${s.id}`;
          if (splitLookup.has(key)) {
            txModified = true;
            const reconciledAmt = splitLookup.get(key) || 0;
            const currentSettled = s.settledAmount !== undefined ? s.settledAmount : s.amount;
            const newSettledAmt = Math.max(0, currentSettled - reconciledAmt);
            if (newSettledAmt <= 0.01) {
              return { ...s, settled: false, settledAmount: undefined, linkedTransactionId: undefined };
            }
            return { ...s, settled: false, settledAmount: Number(newSettledAmt.toFixed(2)) };
          }
          return s;
        });
        if (txModified) txsChanged = true;
        return txModified ? { ...t, splitWith: updatedSplits, updatedAt: now } : t;
      });
    } else if (target?.sourceTransactionId) {
      nextTransactions = state.transactions.map((t) => {
        if (t.id !== target.sourceTransactionId || !t.splitWith) return t;
        txsChanged = true;
        const updatedSplits = t.splitWith.map((s) =>
          !target.sourceSplitEntryId || s.id === target.sourceSplitEntryId
            ? { ...s, settled: false, settledAmount: undefined, linkedTransactionId: undefined }
            : s
        );
        return { ...t, splitWith: updatedSplits, updatedAt: now };
      });
    }

    set({
      settlements: nextSettlements,
      transactions: nextTransactions,
      byMonth: txsChanged ? buildTransactionsByMonthIndex(nextTransactions) : state.byMonth,
    });
    flushPendingSync();
  },

  updateSettlement: (id, updated) => {
    const now = new Date().toISOString();
    set({
      settlements: get().settlements.map((s) => (s.id === id ? { ...s, ...updated, updatedAt: now } : s)),
    });
    flushPendingSync();
  },

  linkSettlementToTransaction: (settlementId, transactionId) => {
    const now = new Date().toISOString();
    set({
      settlements: get().settlements.map((s) =>
        s.id === settlementId ? { ...s, linkedTransactionId: transactionId || undefined, updatedAt: now } : s
      ),
    });
    flushPendingSync();
  },

  quickToggleSettleTransaction: (transactionId, splitEntryId) => {
    const state = get();
    const tx = state.transactions.find((t) => t.id === transactionId);
    if (!tx || !tx.splitWith || !Array.isArray(tx.splitWith)) return undefined;
    const targetEntryId = splitEntryId || tx.splitWith[0]?.id;
    if (!targetEntryId) return undefined;
    const targetEntry = tx.splitWith.find((e) => e.id === targetEntryId);
    if (!targetEntry) return undefined;

    const isCurrentlySettled = Boolean(targetEntry.settled);
    const now = new Date().toISOString();

    if (!isCurrentlySettled) {
      const updatedSplits = tx.splitWith.map((e) =>
        e.id === targetEntryId ? { ...e, settled: true, settledAmount: e.amount } : e
      );
      get().updateTransaction(transactionId, { splitWith: updatedSplits, updatedAt: now });
      if (targetEntry.contactId) {
        // updateTransaction already created a matching SettlementRecord if absent! Return it if present.
        const existing = get().settlements.find(
          (s) => s.sourceTransactionId === transactionId && s.sourceSplitEntryId === targetEntryId
        );
        const contact = get().contacts.find((c) => c.id === targetEntry.contactId);
        emitFinanceEvent({
          type: 'settlement_recorded',
          contactName: contact ? contact.name : 'Contact',
          amount: targetEntry.amount,
          allSettled: false,
        });
        return existing;
      }
      return undefined;
    }

    const updatedSplits = tx.splitWith.map((e) =>
      e.id === targetEntryId ? { ...e, settled: false, settledAmount: undefined } : e
    );
    get().updateTransaction(transactionId, { splitWith: updatedSplits, updatedAt: now });
    return undefined;
  },

  assignSplitToContact: (transactionId, splitEntryId, contactId) => {
    const tx = get().transactions.find((t) => t.id === transactionId);
    if (!tx || !tx.splitWith || !Array.isArray(tx.splitWith)) return;
    const updatedSplits = tx.splitWith.map((e) =>
      e.id === splitEntryId ? { ...e, contactId, label: undefined } : e
    );
    get().updateTransaction(transactionId, { splitWith: updatedSplits, updatedAt: new Date().toISOString() });
  },

  settleSplitEntry: (transactionId, splitEntryId, options) => {
    const state = get();
    const tx = state.transactions.find((t) => t.id === transactionId);
    if (!tx || !tx.splitWith || !Array.isArray(tx.splitWith)) return undefined;
    const targetEntry = tx.splitWith.find((e) => e.id === splitEntryId);
    if (!targetEntry) return undefined;
    const now = new Date().toISOString();

    if (options.settled) {
      const inputAmount =
        typeof options.settledAmount === 'number' ? options.settledAmount : targetEntry.amount;
      if (inputAmount <= 0) return undefined;
      const finalSettledAmount = Math.min(inputAmount, targetEntry.amount);
      const isFullSettlement = finalSettledAmount >= targetEntry.amount - 0.01;

      const updatedSplits = tx.splitWith.map((e) =>
        e.id === splitEntryId
          ? {
              ...e,
              settled: isFullSettlement,
              settledAmount: finalSettledAmount,
              linkedTransactionId: options.linkedTransactionId || undefined,
            }
          : e
      );
      get().updateTransaction(transactionId, { splitWith: updatedSplits, updatedAt: now });

      if (targetEntry.contactId) {
        const existingSettlement = get().settlements.find(
          (s) => s.sourceTransactionId === transactionId && s.sourceSplitEntryId === splitEntryId
        );
        if (existingSettlement) {
          const updatedRecord: SettlementRecord = {
            ...existingSettlement,
            amount: finalSettledAmount,
            date: options.date || existingSettlement.date,
            note: options.note || existingSettlement.note,
            linkedTransactionId: options.linkedTransactionId || undefined,
            direction: targetEntry.direction,
            updatedAt: now,
          };
          get().updateSettlement(existingSettlement.id, updatedRecord);
          return updatedRecord;
        }
        const newSettlement: SettlementRecord = {
          id: generateId('set'),
          contactId: targetEntry.contactId,
          date: options.date || todayLocal(),
          amount: finalSettledAmount,
          note: options.note || `Settlement for "${tx.description}"`,
          createdAt: now,
          updatedAt: now,
          sourceTransactionId: transactionId,
          sourceSplitEntryId: splitEntryId,
          linkedTransactionId: options.linkedTransactionId || undefined,
          direction: targetEntry.direction,
        };
        set({ settlements: [newSettlement, ...get().settlements] });
        flushPendingSync();
        const contact = get().contacts.find((c) => c.id === targetEntry.contactId);
        emitFinanceEvent({
          type: 'settlement_recorded',
          contactName: contact ? contact.name : 'Contact',
          amount: finalSettledAmount,
          allSettled: false,
        });
        return newSettlement;
      }
      return undefined;
    }

    const updatedSplits = tx.splitWith.map((e) =>
      e.id === splitEntryId
        ? { ...e, settled: false, settledAmount: undefined, linkedTransactionId: undefined }
        : e
    );
    get().updateTransaction(transactionId, { splitWith: updatedSplits, updatedAt: now });
    return undefined;
  },
});
