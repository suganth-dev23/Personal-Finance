import React, { useState } from 'react';
import { AnimatePresence, m } from 'framer-motion';
import {
  Palette,
  Shield,
  Cloud,
  Sparkles,
  Database,
  Download,
  UploadCloud,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { GoogleSyncSetupModal } from './GoogleSyncSetupModal';
import { getTodayString } from '../../utils/date';
import { StatementImportView } from '../import/StatementImportView';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { SegmentedPill, type SegmentedPillOption } from '../ui';
import { CloudSyncSection } from './sections/CloudSyncSection';
import { AppearanceSection } from './sections/AppearanceSection';
import { SecuritySection } from './sections/SecuritySection';
import { AISettingsSection } from './sections/AISettingsSection';
import { DataManagementSection } from './sections/DataManagementSection';
import { SPRING_FLUID } from '../../lib/motion-tokens';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import type { ConfirmDialogConfig } from './sections/types';

type SettingsTab = 'appearance' | 'security' | 'sync' | 'ai' | 'data' | 'import';

const SETTINGS_TABS: SegmentedPillOption<SettingsTab>[] = [
  { value: 'appearance', label: 'Appearance', icon: <Palette className="w-3.5 h-3.5" /> },
  { value: 'security', label: 'Security', icon: <Shield className="w-3.5 h-3.5" /> },
  { value: 'sync', label: 'Sync', icon: <Cloud className="w-3.5 h-3.5" /> },
  { value: 'ai', label: 'AI', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { value: 'data', label: 'Data', icon: <Database className="w-3.5 h-3.5" /> },
  { value: 'import', label: 'Import', icon: <UploadCloud className="w-3.5 h-3.5" /> },
];

export const SettingsView: React.FC = () => {
  const reduced = useReducedMotion();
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

  const [activeTab, setActiveTab] = useState<SettingsTab>(
    currentView === 'import' ? 'import' : 'appearance'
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
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Compact Local-First Status Strip */}
      <div className="surface-card rounded-2xl p-5 sm:p-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-reward-fill to-transparent opacity-80" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-tint text-primary shrink-0">
              <Shield className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-ink-1 leading-tight">
                100% Local-First Vault
              </h2>
              <p className="text-xs text-ink-3 mt-0.5 font-numeric">
                IndexedDB v7 · {transactions.length} records · {categories.length} categories ·{' '}
                <span className={isDriveConnected ? 'text-positive font-semibold' : 'text-ink-3'}>
                  {isDriveConnected ? 'Drive Synced' : 'Offline Mode'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:opacity-95 text-on-primary px-4 py-2.5 text-xs sm:text-sm font-bold shadow-xs transition-opacity cursor-pointer shrink-0"
          >
            <Download className="h-4 w-4 stroke-[2.5]" />
            <span>Export Backup</span>
          </button>
        </div>
      </div>

      {/* Tabbed Hub Navigation */}
      <div className="overflow-x-auto pb-1">
        <SegmentedPill
          options={SETTINGS_TABS}
          value={activeTab}
          onChange={setActiveTab}
          layoutId="settings-hub-tabs"
          size="md"
          ariaLabel="Settings sections"
        />
      </div>

      {/* Active Tab Panel */}
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={activeTab}
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
          transition={reduced ? { duration: 0 } : SPRING_FLUID}
          className="space-y-6"
        >
          {activeTab === 'appearance' && (
            <>
              <AppearanceSection />
              <div className="surface-card rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-bold text-ink-1">Currency &amp; Regional Formats</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 surface-sunken rounded-2xl">
                    <span className="text-ink-3 font-semibold block">Currency Symbol</span>
                    <span className="text-base font-extrabold text-ink-1 mt-1 block font-numeric">
                      ₹ (INR - Indian Rupee)
                    </span>
                  </div>
                  <div className="p-4 surface-sunken rounded-2xl">
                    <span className="text-ink-3 font-semibold block">Numbering Standard</span>
                    <span className="text-base font-extrabold text-ink-1 mt-1 block font-numeric">
                      Indian Comma (1,25,000)
                    </span>
                  </div>
                  <div className="p-4 surface-sunken rounded-2xl">
                    <span className="text-ink-3 font-semibold block">Compact Units</span>
                    <span className="text-base font-extrabold text-ink-1 mt-1 block">
                      L (Lakhs) &amp; Cr (Crores)
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'security' && <SecuritySection />}

          {activeTab === 'sync' && (
            <CloudSyncSection
              onOpenSetupModal={() => setIsSetupModalOpen(true)}
              onRequestConfirm={setConfirmDialog}
            />
          )}

          {activeTab === 'ai' && <AISettingsSection />}

          {activeTab === 'data' && (
            <DataManagementSection
              onExportBackup={handleExportBackup}
              onOpenStatementImport={() => setActiveTab('import')}
              onRequestConfirm={setConfirmDialog}
            />
          )}

          {activeTab === 'import' && <StatementImportView />}
        </m.div>
      </AnimatePresence>

      <GoogleSyncSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
      />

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
