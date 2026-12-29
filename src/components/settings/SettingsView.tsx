import React, { useState } from 'react';
import {
  Settings as SettingsIcon,
  Shield,
  Download,
  UploadCloud,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { GoogleSyncSetupModal } from './GoogleSyncSetupModal';
import { getTodayString } from '../../utils/date';
import { StatementImportView } from '../import/StatementImportView';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { CloudSyncSection } from './sections/CloudSyncSection';
import { AppearanceSection } from './sections/AppearanceSection';
import { SecuritySection } from './sections/SecuritySection';
import { AISettingsSection } from './sections/AISettingsSection';
import { DataManagementSection } from './sections/DataManagementSection';
import type { ConfirmDialogConfig } from './sections/types';

export const SettingsView: React.FC = () => {
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogConfig | null>(null);
  const {
    exportBackupJSON,
    transactions,
    categories,
    isDriveConnected,
    currentView,
  } = useFinanceStore(
    useShallow((s) => ({
      exportBackupJSON: s.exportBackupJSON,
      transactions: s.transactions,
      categories: s.categories,
      isDriveConnected: s.isDriveConnected,
      currentView: s.currentView,
    }))
  );

  const [activeTab, setActiveTab] = useState<'settings' | 'import'>(
    currentView === 'import' ? 'import' : 'settings'
  );
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);

  const handleExportBackup = () => {
    const jsonStr = exportBackupJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dhanveda_backup_${getTodayString()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Settings vs Statement Import Tabs */}
      <div className="flex items-center p-1 bg-sunken rounded-2xl border border-line max-w-md shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
            activeTab === 'settings'
              ? 'bg-surface text-ink-1 dark:text-reward shadow-xs'
              : 'text-ink-3 hover:text-ink-1'
          }`}
        >
          <SettingsIcon className="w-4 h-4" />
          <span>General & Sync</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
            activeTab === 'import'
              ? 'bg-surface text-ink-1 dark:text-reward shadow-xs'
              : 'text-ink-3 hover:text-ink-1'
          }`}
        >
          <UploadCloud className="w-4 h-4" />
          <span>Statement Import</span>
        </button>
      </div>

      {activeTab === 'import' ? (
        <StatementImportView />
      ) : (
        <>
          {/* Privacy Guarantee Header: Mineral Card with Gold Security Highlight */}
          <div className="relative overflow-hidden rounded-2xl bg-surface text-ink-1 p-6 sm:p-8 border border-line shadow-sm">
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-xl bg-primary-tint text-primary">
                    <Shield className="h-4 w-4" />
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-ink-3">
                    DATA SOVEREIGNTY &amp; ARCHITECTURE
                  </span>
                </div>
                <p className="text-xs text-ink-3 mb-1">Client-Side Storage Guarantee</p>
                <div className="flex items-baseline gap-3">
                  <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-ink-1">
                    100% Local-First
                  </h2>
                  <span className="text-sm font-semibold text-positive">Private IndexedDB</span>
                </div>
                <p className="mt-2 text-xs text-ink-3">
                  All financial records, goals, and API keys are stored solely inside your browser's private database.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary hover:opacity-95 text-on-primary px-5 py-3 text-sm font-bold shadow-sm transition-colors active:scale-[0.98]"
                >
                  <Download className="h-4 w-4 stroke-[2.5]" />
                  <span>Export Full Backup</span>
                </button>
              </div>
            </div>

            {/* 4-column summary strip */}
            <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 border-t border-line">
              <div className="rounded-2xl bg-sunken p-3.5 border border-line">
                <span className="text-xs text-ink-3">Local Engine</span>
                <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">IndexedDB v4</p>
              </div>
              <div className="rounded-2xl bg-sunken p-3.5 border border-line">
                <span className="text-xs text-ink-3">Cloud Sync</span>
                <p
                  className={`text-lg font-bold mt-0.5 ${
                    isDriveConnected ? 'text-positive' : 'text-ink-3'
                  }`}
                >
                  {isDriveConnected ? 'Drive Connected' : 'Offline Mode'}
                </p>
              </div>
              <div className="rounded-2xl bg-sunken p-3.5 border border-line">
                <span className="text-xs text-ink-3">Ledger Count</span>
                <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">
                  {transactions.length} records
                </p>
              </div>
              <div className="rounded-2xl bg-sunken p-3.5 border border-line">
                <span className="text-xs text-ink-3">Categories</span>
                <p className="text-lg font-bold font-numeric text-ink-1 mt-0.5">
                  {categories.length} types
                </p>
              </div>
            </div>
          </div>

          <CloudSyncSection
            onOpenSetupModal={() => setIsSetupModalOpen(true)}
            onRequestConfirm={setConfirmDialog}
          />

          <AppearanceSection />

          <SecuritySection />

          {/* Currency & Locale Preferences */}
          <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-4">
            <h3 className="text-base font-bold text-ink-1 flex items-center gap-2">
              <span>Currency & Regional Formats</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 bg-sunken rounded-2xl border border-line">
                <span className="text-ink-3 font-semibold block">Currency Symbol</span>
                <span className="text-base font-extrabold text-ink-1 mt-1 block font-numeric">
                  ₹ (INR - Indian Rupee)
                </span>
              </div>

              <div className="p-4 bg-sunken rounded-2xl border border-line">
                <span className="text-ink-3 font-semibold block">Numbering Standard</span>
                <span className="text-base font-extrabold text-ink-1 mt-1 block font-numeric">
                  Indian Comma (1,25,000)
                </span>
              </div>

              <div className="p-4 bg-sunken rounded-2xl border border-line">
                <span className="text-ink-3 font-semibold block">Compact Units</span>
                <span className="text-base font-extrabold text-ink-1 mt-1 block">
                  L (Lakhs) & Cr (Crores)
                </span>
              </div>
            </div>
          </div>

          <AISettingsSection />

          <DataManagementSection
            onExportBackup={handleExportBackup}
            onOpenStatementImport={() => setActiveTab('import')}
            onRequestConfirm={setConfirmDialog}
          />

          {/* Google Cloud Drive Sync Setup Modal */}
          <GoogleSyncSetupModal
            isOpen={isSetupModalOpen}
            onClose={() => setIsSetupModalOpen(false)}
          />
        </>
      )}

      <ConfirmDialog
        isOpen={Boolean(confirmDialog?.isOpen)}
        title={confirmDialog?.title || 'Confirm Action'}
        message={confirmDialog?.message || ''}
        confirmLabel={confirmDialog?.confirmLabel || 'Confirm'}
        variant={confirmDialog?.variant || 'primary'}
        onConfirm={() => {
          if (confirmDialog?.onConfirm) confirmDialog.onConfirm();
          setConfirmDialog(null);
        }}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
};
