import React, { useState, useRef } from 'react';
import {
  Download,
  Upload,
  UploadCloud,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../../store/useFinanceStore';
import { useToast } from '../../../context/ToastContext';
import type { ConfirmDialogConfig } from './types';

const MAX_BACKUP_SIZE_BYTES = 25 * 1024 * 1024; // 25MB limit

interface DataManagementSectionProps {
  onExportBackup: () => void;
  onOpenStatementImport: () => void;
  onRequestConfirm: (config: ConfirmDialogConfig) => void;
}

export const DataManagementSection: React.FC<DataManagementSectionProps> = ({
  onExportBackup,
  onOpenStatementImport,
  onRequestConfirm,
}) => {
  const { showToast } = useToast();
  const {
    resetToDemoData,
    clearAllData,
    importBackupJSON,
    transactions,
    budgets,
    investments,
    dreams,
  } = useFinanceStore(
    useShallow((s) => ({
      resetToDemoData: s.resetToDemoData,
      clearAllData: s.clearAllData,
      importBackupJSON: s.importBackupJSON,
      transactions: s.transactions,
      budgets: s.budgets,
      investments: s.investments,
      dreams: s.dreams,
    }))
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_BACKUP_SIZE_BYTES) {
      showToast('danger', 'File Too Large', 'Backup file exceeds 25MB limit.');
      setImportStatus('Backup file exceeds 25MB limit.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result;
        if (typeof content !== 'string' || !content.trim()) {
          showToast('danger', 'Invalid Backup', 'The selected backup file is empty.');
          setImportStatus('Backup file is empty.');
          return;
        }

        onRequestConfirm({
          isOpen: true,
          title: 'Restore Database Backup',
          message:
            'Replace your current data with this backup? A safety backup will automatically be downloaded. This cannot be undone.',
          confirmLabel: 'Restore Backup',
          variant: 'warning',
          onConfirm: () => {
            const ok = importBackupJSON(content, { onToast: showToast, skipConfirm: true });
            if (ok) {
              setImportStatus('Backup restored successfully!');
            } else {
              setImportStatus('Restore was cancelled or rejected.');
            }
          },
        });
      } catch (err) {
        console.error('Restore error:', err);
        setImportStatus('Invalid JSON file format.');
        showToast('danger', 'Parse Error', 'The selected file could not be parsed as valid JSON.');
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };
    reader.onerror = () => {
      setImportStatus('Failed to read file from disk.');
      showToast('danger', 'Read Error', 'Could not read backup file from disk.');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-4">
      <h3 className="text-base font-bold text-ink-1">Data Backup &amp; Management</h3>
      <p className="text-xs text-ink-3 font-numeric">
        Currently tracking {transactions.length} transactions, {budgets.length} budgets,{' '}
        {investments.length} investment holdings, and {dreams.length} goals.
      </p>

      {importStatus && (
        <div className="p-3 bg-sunken border border-line rounded-2xl text-xs font-semibold text-ink-1">
          {importStatus}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        {/* Export JSON */}
        <div className="p-5 rounded-2xl border border-line bg-sunken flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-sm text-ink-1">Export Full Backup (JSON)</h4>
            <p className="text-xs text-ink-3 mt-1">
              Save a complete JSON file with all your finances to keep an offline backup or migrate between devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportBackup}
            className="press mt-4 flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-primary hover:opacity-95 text-on-primary shadow-xs rounded-xl text-xs font-bold transition-colors shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download JSON Backup</span>
          </button>
        </div>

        {/* Import JSON */}
        <div className="p-5 rounded-2xl border border-line bg-sunken flex flex-col justify-between">
          <div>
            <h4 className="font-bold text-sm text-ink-1">Restore From Backup (JSON)</h4>
            <p className="text-xs text-ink-3 mt-1">
              Load your previously saved JSON file to restore your transactions and goals.
            </p>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json, application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="press mt-4 w-full flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-sunken hover:bg-sunken/80 text-ink-1 rounded-xl text-xs font-bold transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Select Backup File</span>
            </button>
          </div>
        </div>

        {/* Bank & Credit Card Statement Import */}
        <div className="sm:col-span-2 p-4 rounded-2xl border border-primary/20 bg-primary/5 dark:bg-primary-tint flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm text-ink-1 flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-primary" />
              <span>Bank &amp; Credit Card Statement Import</span>
            </h4>
            <p className="text-xs text-ink-3 mt-0.5">
              Auto-parse and categorize statements from HDFC, SBI, ICICI, Axis &amp; UPI (CSV or PDF).
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenStatementImport}
            className="press flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-primary hover:opacity-95 text-on-primary shadow-xs rounded-xl text-xs font-bold transition-colors shadow-xs shrink-0"
          >
            <span>Open Statement Importer</span>
            <UploadCloud className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Reset / Demo options */}
      <div className="pt-4 border-t border-line flex flex-col sm:flex-row items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            onRequestConfirm({
              isOpen: true,
              title: 'Load Realistic Sample Data',
              message:
                'Reset app state to realistic Indian sample demo data? (Swiggy, Zepto, HDFC Salary, SIPs, Gold, Goals)',
              confirmLabel: 'Load Sample Data',
              variant: 'warning',
              onConfirm: () => {
                resetToDemoData();
                showToast('success', 'Demo Data Loaded', 'Sample data loaded successfully.');
              },
            });
          }}
          className="flex items-center gap-1.5 text-xs font-bold text-primary hover:underline min-h-[44px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reset with Realistic Indian Sample Data</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onRequestConfirm({
              isOpen: true,
              title: 'Clear All Local Data',
              message:
                'WARNING: Are you sure you want to permanently clear all data from this browser? This cannot be undone.',
              confirmLabel: 'Permanently Wipe Data',
              variant: 'danger',
              onConfirm: () => {
                clearAllData();
                showToast('info', 'Data Cleared', 'All local data has been permanently cleared.');
              },
            });
          }}
          className="flex items-center gap-1.5 text-xs font-bold text-negative hover:underline min-h-[44px]"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear All Local Data</span>
        </button>
      </div>
    </div>
  );
};
