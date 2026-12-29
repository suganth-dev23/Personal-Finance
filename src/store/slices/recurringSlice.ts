import type { StateCreator } from 'zustand';
import { RecurringPayment, RecurringPaymentLog } from '../../types/finance';
import { generateId } from '../../utils/id';
import { getTodayString } from '../../utils/date';
import { addTombstone } from '../../utils/db';
import { emitFinanceEvent, savePreferencesRecord, scheduleArrayPersist } from '../persistence';
import type { FinanceStore, RecurringSlice } from '../types';

export const createRecurringSlice: StateCreator<FinanceStore, [], [], RecurringSlice> = (set, get) => ({
  recurringPayments: [],
  recurringPaymentLogs: [],
  notRecurringTxIds: new Set<string>(),

  addRecurringPayment: (paymentData) => {
    const now = new Date().toISOString();
    const newPayment: RecurringPayment = {
      ...paymentData,
      id: generateId('rec'),
      createdAt: now,
      updatedAt: now,
    };
    const next = [newPayment, ...get().recurringPayments];
    set({ recurringPayments: next });
    if (get().isInitialized) scheduleArrayPersist('recurringPayments', next);
    return newPayment;
  },

  updateRecurringPayment: (id, updated) => {
    const now = new Date().toISOString();
    const next = get().recurringPayments.map((p) =>
      p.id === id ? { ...p, ...updated, updatedAt: now } : p
    );
    set({ recurringPayments: next });
    if (get().isInitialized) scheduleArrayPersist('recurringPayments', next);
  },

  deleteRecurringPayment: (id) => {
    void addTombstone('recurringPayments', id);
    const state = get();
    state.recurringPaymentLogs
      .filter((l) => l.recurringPaymentId === id)
      .forEach((l) => {
        void addTombstone('recurringPaymentLogs', l.id);
      });
    const nextPayments = state.recurringPayments.filter((p) => p.id !== id);
    const nextLogs = state.recurringPaymentLogs.filter((l) => l.recurringPaymentId !== id);
    set({ recurringPayments: nextPayments, recurringPaymentLogs: nextLogs });
    if (state.isInitialized) {
      scheduleArrayPersist('recurringPayments', nextPayments);
      scheduleArrayPersist('recurringPaymentLogs', nextLogs);
    }
  },

  pauseRecurringPayment: (id) => {
    const now = new Date().toISOString();
    const next = get().recurringPayments.map((p) =>
      p.id === id ? { ...p, isActive: !p.isActive, updatedAt: now } : p
    );
    set({ recurringPayments: next });
    if (get().isInitialized) scheduleArrayPersist('recurringPayments', next);
  },

  markRecurringPaymentPaid: (
    recurringPaymentId,
    dueDate,
    actualAmount,
    linkedTransactionId,
    createTransaction,
    paymentMethod,
    paidDate
  ) => {
    const state = get();
    const payment = state.recurringPayments.find((p) => p.id === recurringPaymentId);
    if (!payment) return;

    const resolvedPaidAmount = actualAmount !== undefined ? actualAmount : payment.amount;
    const resolvedPaidDate = paidDate || getTodayString();
    const now = new Date().toISOString();

    let txId = linkedTransactionId;
    const existingLog = state.recurringPaymentLogs.find(
      (l) => l.recurringPaymentId === recurringPaymentId && l.dueDate === dueDate
    );
    if (existingLog && !txId && existingLog.linkedTransactionId) {
      txId = existingLog.linkedTransactionId;
    }

    const shouldCreateTx =
      createTransaction !== undefined ? createTransaction : Boolean(payment.autoLogTransaction);

    if (shouldCreateTx && !txId) {
      const existingTx = get().transactions.find(
        (t) =>
          t.type === 'debit' &&
          t.category === payment.category &&
          t.description === `${payment.name} (Recurring: ${dueDate})`
      );
      if (existingTx) {
        txId = existingTx.id;
      } else {
        const newTx = get().addTransaction(
          {
            date: resolvedPaidDate,
            amount: resolvedPaidAmount,
            type: 'debit',
            category: payment.category,
            description: `${payment.name} (Recurring: ${dueDate})`,
            paymentMethod: paymentMethod || payment.paymentMethod || 'Other',
            source: 'manual',
          },
          { silent: true }
        );
        txId = newTx.id;
      }
    }

    let nextLogs: RecurringPaymentLog[];
    if (existingLog) {
      const updatedLog: RecurringPaymentLog = {
        ...existingLog,
        paidDate: resolvedPaidDate,
        amount: resolvedPaidAmount,
        linkedTransactionId: txId || existingLog.linkedTransactionId,
        updatedAt: now,
      };
      nextLogs = get().recurringPaymentLogs.map((l) => (l.id === existingLog.id ? updatedLog : l));
    } else {
      const newLog: RecurringPaymentLog = {
        id: generateId('reclog'),
        recurringPaymentId,
        dueDate,
        paidDate: resolvedPaidDate,
        amount: resolvedPaidAmount,
        linkedTransactionId: txId,
        createdAt: now,
        updatedAt: now,
      };
      nextLogs = [newLog, ...get().recurringPaymentLogs];
    }

    set({ recurringPaymentLogs: nextLogs });
    if (get().isInitialized) scheduleArrayPersist('recurringPaymentLogs', nextLogs);

    emitFinanceEvent({
      type: 'recurring_paid',
      paymentName: payment.name,
      amount: resolvedPaidAmount,
    });
  },

  toggleNotRecurring: (txId) => {
    const next = new Set(get().notRecurringTxIds);
    const ids = Array.isArray(txId) ? txId : [txId];
    for (const id of ids) {
      if (next.has(id)) next.delete(id);
      else next.add(id);
    }
    set({ notRecurringTxIds: next });
    savePreferencesRecord();
  },
});
