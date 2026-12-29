import React, { useState } from 'react';
import {
  Cloud,
  CloudOff,
  Key,
  AlertCircle,
  Shield,
  RefreshCw,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../../store/useFinanceStore';
import { googleAuthService } from '../../../services/googleAuth';
import { useToast } from '../../../context/ToastContext';
import type { ConfirmDialogConfig } from './types';

interface CloudSyncSectionProps {
  onOpenSetupModal: () => void;
  onRequestConfirm: (config: ConfirmDialogConfig) => void;
}

export const CloudSyncSection: React.FC<CloudSyncSectionProps> = ({
  onOpenSetupModal,
  onRequestConfirm,
}) => {
  const { showToast } = useToast();
  const {
    syncStatus,
    lastSyncedAt,
    syncError,
    isDriveConnected,
    driveUserEmail,
    triggerSync,
    connectDrive,
    disconnectDrive,
  } = useFinanceStore(
    useShallow((s) => ({
      syncStatus: s.syncStatus,
      lastSyncedAt: s.lastSyncedAt,
      syncError: s.syncError,
      isDriveConnected: s.isDriveConnected,
      driveUserEmail: s.driveUserEmail,
      triggerSync: s.triggerSync,
      connectDrive: s.connectDrive,
      disconnectDrive: s.disconnectDrive,
    }))
  );

  const [isManualSyncing, setIsManualSyncing] = useState(false);

  const handleManualSync = async () => {
    setIsManualSyncing(true);
    await triggerSync(true);
    setIsManualSyncing(false);
  };

  return (
    <>
      {/* Section Header: Cloud Sync */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-ink-1 tracking-tight">
            Google Drive Cloud Sync
          </h3>
          <p className="text-xs text-ink-3">
            Multi-device automatic synchronization using your own Google Drive storage
          </p>
        </div>
        <span className="text-xs font-semibold text-ink-3">
          {isDriveConnected ? 'Active' : 'Disconnected'}
        </span>
      </div>

      {/* Google Drive Cross-Device Sync */}
      <div className="bg-surface rounded-2xl p-6 shadow-sm border border-line space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary-tint text-primary shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-ink-1 flex items-center gap-2">
                <span>Google Drive Cloud Sync &amp; Multi-Device</span>
                {isDriveConnected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-positive-tint text-positive">
                    <span className="w-1.5 h-1.5 rounded-full bg-positive animate-pulse"></span>
                    Connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-sunken text-ink-3 border border-line">
                    Not Connected
                  </span>
                )}
              </h3>
              <p className="text-xs text-ink-3 mt-0.5">
                Sync peer-to-cloud across mobile and desktop using your private Google Drive app folder.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSetupModal}
            className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] bg-sunken hover:bg-sunken/80 text-ink-2 border border-line rounded-xl text-xs font-bold transition-colors shrink-0"
          >
            <Key className="w-3.5 h-3.5" />
            <span>Setup Guide / Client ID</span>
          </button>
        </div>

        {/* Sync Info Banner */}
        <div className="p-4 rounded-2xl border border-line bg-sunken space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-ink-3 font-semibold block">Google Account</span>
              <span className="text-ink-1 font-bold mt-0.5 truncate block">
                {isDriveConnected ? driveUserEmail || 'Connected' : 'None'}
              </span>
            </div>
            <div>
              <span className="text-ink-3 font-semibold block">Last Synced</span>
              <span className="text-ink-1 font-bold font-numeric mt-0.5 block">
                {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Never'}
              </span>
            </div>
            <div>
              <span className="text-ink-3 font-semibold block">Status</span>
              <span className="text-ink-1 font-bold mt-0.5 block">
                {syncStatus === 'syncing' || isManualSyncing
                  ? 'Syncing changes...'
                  : syncError
                  ? `Error: ${syncError}`
                  : isDriveConnected
                  ? 'Up to date'
                  : googleAuthService.hasClientId()
                  ? 'Ready to connect'
                  : 'Needs Client ID'}
              </span>
            </div>
          </div>

          {syncError && (
            <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line">
            <div className="flex items-center gap-1.5 text-xs text-ink-3">
              <Shield className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                Drive folder: <code>appDataFolder</code>. AI API keys are stored locally &amp; never synced.
              </span>
            </div>

            <div className="flex items-center gap-2">
              {isDriveConnected ? (
                <>
                  <button
                    type="button"
                    onClick={handleManualSync}
                    disabled={syncStatus === 'syncing' || isManualSyncing}
                    className="press flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:opacity-95 text-on-primary shadow-xs rounded-xl text-xs font-bold transition-colors disabled:opacity-50 shadow-sm"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        syncStatus === 'syncing' || isManualSyncing ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {syncStatus === 'syncing' || isManualSyncing ? 'Syncing...' : 'Sync Now'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onRequestConfirm({
                        isOpen: true,
                        title: 'Disconnect Google Drive',
                        message:
                          'Disconnect Google Drive? Your local financial records will remain completely intact.',
                        confirmLabel: 'Disconnect',
                        variant: 'warning',
                        onConfirm: () => {
                          disconnectDrive();
                          showToast('info', 'Drive Disconnected', 'Google Drive was disconnected.');
                        },
                      });
                    }}
                    className="press flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] bg-sunken hover:bg-negative-tint hover:text-negative text-ink-2 rounded-xl text-xs font-bold transition-colors"
                  >
                    <CloudOff className="w-3.5 h-3.5" />
                    <span>Disconnect</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!googleAuthService.hasClientId()) {
                      onOpenSetupModal();
                    } else {
                      connectDrive();
                    }
                  }}
                  className="press flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] bg-primary hover:opacity-95 text-on-primary shadow-xs rounded-xl text-xs font-bold transition-colors shadow-sm"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>
                    {googleAuthService.hasClientId()
                      ? 'Connect Google Drive'
                      : 'Configure Client ID'}
                  </span>
                </button>
              )}
            </div>
          </div>
          <div className="pt-3 border-t border-line flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
            <label htmlFor="drive-e2e-passphrase" className="text-xs font-semibold text-ink-2">
              Optional E2E Encryption Passphrase (memory-only, AES-256-GCM)
            </label>
            <input
              id="drive-e2e-passphrase"
              type="password"
              placeholder="Leave blank for gzip-only sync"
              onChange={(e) => {
                import('../../../services/driveSync').then(({ driveSyncService }) => {
                  driveSyncService.setSyncPassphrase(e.target.value || null);
                });
              }}
              className="sm:w-64 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs text-ink-1 focus:border-primary focus:outline-none"
            />
          </div>
        </div>
      </div>
    </>
  );
};
