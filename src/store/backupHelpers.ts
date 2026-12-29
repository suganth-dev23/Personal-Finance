import { EmergencyFund } from '../types/finance';
import { getTodayString } from '../utils/date';
import {
  normalizeAIHealthReport,
  normalizeBudget,
  normalizeCategory,
  normalizeContact,
  normalizeDream,
  normalizeEmergencyFund,
  normalizeInvestment,
  normalizeRecurringPayment,
  normalizeRecurringPaymentLog,
  normalizeSettlement,
  normalizeTransaction,
  validateStoreRecords,
} from '../utils/recordValidation';
import { saveAllToStore, saveSingleRecord } from '../utils/db';
import { emitFinanceEvent, prevPersisted } from './persistence';
import { buildTransactionsByMonthIndex } from './selectors';
import type { BackupImportOptions, FinanceStore } from './types';

function downloadBlob(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

export function buildBackupJSON(state: FinanceStore): string {
  return JSON.stringify(
    {
      version: '2.1',
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      categories: state.categories,
      budgets: state.budgets,
      emergencyFund: state.emergencyFund,
      investments: state.investments,
      dreams: state.dreams,
      contacts: state.contacts,
      settlements: state.settlements,
      recurringPayments: state.recurringPayments,
      recurringPaymentLogs: state.recurringPaymentLogs,
      aiReports: state.aiReports,
      userPreferences: {
        darkMode: state.darkMode,
        notRecurringTxIds: Array.from(state.notRecurringTxIds),
      },
    },
    null,
    2
  );
}

function sanitizeJsonValue(val: unknown): unknown {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(sanitizeJsonValue);
  const clean: Record<string, unknown> = {};
  const record = val as Record<string, unknown>;
  for (const k of Object.keys(record)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = sanitizeJsonValue(record[k]);
  }
  return clean;
}

export function performBackupImport(
  jsonStr: string,
  state: FinanceStore,
  set: (partial: Partial<FinanceStore>) => void,
  options?: BackupImportOptions
): boolean {
  const notify = (
    variant: 'success' | 'danger' | 'warning' | 'info',
    title: string,
    message?: string,
    duration?: number,
    action?: { label: string; onClick: () => void }
  ) => {
    if (options?.onToast) options.onToast(variant, title, message, duration, action);
    else console.warn(`[Restore] ${title}: ${message || ''}`);
  };

  try {
    if (!jsonStr || typeof jsonStr !== 'string' || !jsonStr.trim()) {
      notify('danger', 'Invalid Backup', 'The selected backup file is empty.');
      return false;
    }
    if (jsonStr.length > 25 * 1024 * 1024) {
      notify('danger', 'File Too Large', 'Backup file exceeds 25MB limit.');
      return false;
    }

    const parsed: unknown = JSON.parse(jsonStr, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') return undefined;
      return value;
    });
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      notify('danger', 'Invalid Format', 'Backup file is not a valid DhanVeda backup object.');
      return false;
    }

    const parsedObj = parsed as Record<string, unknown>;
    if (parsedObj.version) {
      const major = parseInt(String(parsedObj.version).split('.')[0], 10);
      if (Number.isFinite(major) && major > 2) {
        notify(
          'danger',
          'Incompatible Version',
          `This backup is from a newer version of DhanVeda (version ${String(parsedObj.version)}). Please update DhanVeda to restore this file.`
        );
        return false;
      }
    }

    const sanitized = sanitizeJsonValue(parsedObj);
    if (!sanitized || typeof sanitized !== 'object' || Array.isArray(sanitized)) {
      notify('danger', 'Invalid Format', 'Backup file is not a valid DhanVeda backup object.');
      return false;
    }
    const data = sanitized as Record<string, unknown>;

    const arrayStoreKeys = [
      'transactions',
      'categories',
      'budgets',
      'investments',
      'dreams',
      'contacts',
      'settlements',
      'recurringPayments',
      'recurringPaymentLogs',
      'aiReports',
    ] as const;

    let recognizedDataFound = false;
    for (const key of arrayStoreKeys) {
      if (key in data) {
        if (!Array.isArray(data[key])) {
          notify('danger', 'Corrupt Backup', `Invalid backup: store "${key}" is not an array.`);
          return false;
        }
        recognizedDataFound = true;
      }
    }

    if ('emergencyFund' in data && data.emergencyFund) {
      if (typeof data.emergencyFund !== 'object' || Array.isArray(data.emergencyFund)) {
        notify('danger', 'Corrupt Backup', 'Invalid backup: emergencyFund is not an object.');
        return false;
      }
      recognizedDataFound = true;
    }

    let userPreferencesObj: Record<string, unknown> | null = null;
    if ('userPreferences' in data && data.userPreferences) {
      if (typeof data.userPreferences !== 'object' || Array.isArray(data.userPreferences)) {
        notify('danger', 'Corrupt Backup', 'Invalid backup: userPreferences is not an object.');
        return false;
      }
      recognizedDataFound = true;
      userPreferencesObj = data.userPreferences as Record<string, unknown>;
    }

    if (!recognizedDataFound) {
      notify('danger', 'Invalid Backup', 'No recognized DhanVeda store structures found in the file.');
      return false;
    }

    const backupCounts: Array<{ name: string; count: number }> = [];
    let totalImported = 0;
    let totalSkipped = 0;
    const skippedDetails: string[] = [];

    const validateStore = <T,>(
      name: string,
      rawItems: unknown,
      normalizer: (item: unknown) => T | null
    ): { ok: true; valid: T[] | undefined } | { ok: false } => {
      if (!Array.isArray(rawItems)) return { ok: true, valid: undefined };
      backupCounts.push({ name, count: rawItems.length });
      const { valid, invalidCount } = validateStoreRecords(rawItems, normalizer);
      if (rawItems.length > 0 && invalidCount / rawItems.length > 0.05) {
        notify(
          'danger',
          'Restore Rejected',
          `Backup rejected: ${Math.round((invalidCount / rawItems.length) * 100)}% of ${name} records are invalid (${invalidCount} of ${rawItems.length} failed). No changes were made.`
        );
        return { ok: false };
      }
      totalImported += valid.length;
      totalSkipped += invalidCount;
      if (invalidCount > 0) skippedDetails.push(`${name}: ${invalidCount} invalid record(s) skipped`);
      return { ok: true, valid };
    };

    const txRes = validateStore('transactions', data.transactions, normalizeTransaction);
    if (!txRes.ok) return false;
    const catRes = validateStore('categories', data.categories, normalizeCategory);
    if (!catRes.ok) return false;
    const budgetsRes = validateStore('budgets', data.budgets, normalizeBudget);
    if (!budgetsRes.ok) return false;
    const invRes = validateStore('investments', data.investments, normalizeInvestment);
    if (!invRes.ok) return false;
    const dreamsRes = validateStore('goals', data.dreams, normalizeDream);
    if (!dreamsRes.ok) return false;
    const contactsRes = validateStore('contacts', data.contacts, normalizeContact);
    if (!contactsRes.ok) return false;
    const settlementsRes = validateStore('settlements', data.settlements, normalizeSettlement);
    if (!settlementsRes.ok) return false;
    const recPayRes = validateStore('recurring payments', data.recurringPayments, normalizeRecurringPayment);
    if (!recPayRes.ok) return false;
    const recLogsRes = validateStore('recurring payment logs', data.recurringPaymentLogs, normalizeRecurringPaymentLog);
    if (!recLogsRes.ok) return false;
    const aiReportsRes = validateStore('AI reports', data.aiReports, normalizeAIHealthReport);
    if (!aiReportsRes.ok) return false;

    let validEmergencyFund: EmergencyFund | undefined;
    if (data.emergencyFund && typeof data.emergencyFund === 'object') {
      const normEF = normalizeEmergencyFund(data.emergencyFund);
      if (!normEF) {
        notify('danger', 'Restore Rejected', 'Backup rejected: emergency fund data is corrupt.');
        return false;
      }
      validEmergencyFund = normEF;
    }

    const currentParts: string[] = [];
    if (state.transactions.length > 0) currentParts.push(`${state.transactions.length} transactions`);
    if (state.budgets.length > 0) currentParts.push(`${state.budgets.length} budgets`);
    if (state.investments.length > 0) currentParts.push(`${state.investments.length} investments`);
    const backupSummary = backupCounts
      .filter((e) => e.count > 0)
      .map((e) => `${e.count} ${e.name}`)
      .join(', ');

    if (!options?.skipConfirm) {
      const confirmMsg = `Replace your current data (${currentParts.join(', ') || 'no data'}) with this backup (${backupSummary || '1 record'})? This cannot be undone.`;
      if (typeof window !== 'undefined' && !window.confirm(confirmMsg)) {
        notify('info', 'Restore Cancelled', 'No changes were made to your data.');
        return false;
      }
    }

    try {
      downloadBlob(
        buildBackupJSON(state),
        `dhanveda-safety-backup-${getTodayString()}.json`,
        'application/json'
      );
    } catch (backupErr) {
      console.error('Safety backup download error:', backupErr);
    }

    emitFinanceEvent({ type: 'bulk_data_loaded' });

    const patch: Partial<FinanceStore> = {};
    if (txRes.valid) {
      saveAllToStore('transactions', txRes.valid).catch(console.error);
      prevPersisted.transactions = txRes.valid;
      patch.transactions = txRes.valid;
      patch.byMonth = buildTransactionsByMonthIndex(txRes.valid);
    }
    if (catRes.valid) {
      saveAllToStore('categories', catRes.valid).catch(console.error);
      prevPersisted.categories = catRes.valid;
      patch.categories = catRes.valid;
    }
    if (budgetsRes.valid) {
      saveAllToStore('budgets', budgetsRes.valid).catch(console.error);
      prevPersisted.budgets = budgetsRes.valid;
      patch.budgets = budgetsRes.valid;
    }
    if (validEmergencyFund) {
      saveSingleRecord('emergencyFund', { ...validEmergencyFund, id: 'current' }).catch(console.error);
      prevPersisted.emergencyFund = validEmergencyFund;
      patch.emergencyFund = validEmergencyFund;
    }
    if (invRes.valid) {
      saveAllToStore('investments', invRes.valid).catch(console.error);
      prevPersisted.investments = invRes.valid;
      patch.investments = invRes.valid;
    }
    if (dreamsRes.valid) {
      saveAllToStore('dreams', dreamsRes.valid).catch(console.error);
      prevPersisted.dreams = dreamsRes.valid;
      patch.dreams = dreamsRes.valid;
    }
    if (contactsRes.valid) {
      saveAllToStore('contacts', contactsRes.valid).catch(console.error);
      prevPersisted.contacts = contactsRes.valid;
      patch.contacts = contactsRes.valid;
    }
    if (settlementsRes.valid) {
      saveAllToStore('settlements', settlementsRes.valid).catch(console.error);
      prevPersisted.settlements = settlementsRes.valid;
      patch.settlements = settlementsRes.valid;
    }
    if (recPayRes.valid) {
      saveAllToStore('recurringPayments', recPayRes.valid).catch(console.error);
      prevPersisted.recurringPayments = recPayRes.valid;
      patch.recurringPayments = recPayRes.valid;
    }
    if (recLogsRes.valid) {
      saveAllToStore('recurringPaymentLogs', recLogsRes.valid).catch(console.error);
      prevPersisted.recurringPaymentLogs = recLogsRes.valid;
      patch.recurringPaymentLogs = recLogsRes.valid;
    }
    if (aiReportsRes.valid) {
      saveAllToStore('aiReports', aiReportsRes.valid).catch(console.error);
      prevPersisted.aiReports = aiReportsRes.valid;
      patch.aiReports = aiReportsRes.valid;
    }
    set(patch);

    if (userPreferencesObj) {
      if (userPreferencesObj.darkMode !== undefined) {
        state.setDarkMode(Boolean(userPreferencesObj.darkMode));
      }
      if (Array.isArray(userPreferencesObj.notRecurringTxIds)) {
        const validIds = userPreferencesObj.notRecurringTxIds.filter(
          (id: unknown): id is string => typeof id === 'string'
        );
        set({ notRecurringTxIds: new Set(validIds) });
      }
    }

    if (totalSkipped > 0) {
      notify('info', 'Restore Complete', `Imported ${totalImported}, skipped ${totalSkipped}`, 6000, {
        label: 'download list',
        onClick: () =>
          downloadBlob(
            skippedDetails.join('\n'),
            `dhanveda-skipped-records-${getTodayString()}.txt`,
            'text/plain'
          ),
      });
    } else {
      notify('success', 'Backup Restored', `All ${totalImported} records were restored successfully.`, 5000);
    }

    return true;
  } catch (e) {
    console.error('Failed to import backup JSON:', e);
    notify('danger', 'Restore Error', 'An unexpected error occurred while reading the backup file.');
    return false;
  }
}
