import { describe, expect, it, vi } from 'vitest';
import {
  decryptPayload,
  encryptPayload,
  generateSaltHex,
  gzipCompress,
  gzipDecompress,
  hashPinWithSalt,
} from '../crypto';
import {
  DriveSyncService,
  PreconditionFailedError,
  mergeArrayStoreLWW,
} from '../../services/driveSync';
import { decodeSyncResponse, encodeSyncPayload } from '../../services/driveSyncCodec';
import { clampDayOfMonth, getDaysInMonth } from '../recurringDates';
import type { SyncPayload, TombstoneRecord, Transaction } from '../../types/finance';

describe('Crypto, Compression, DriveSync LWW/412 & Recurring Month-End Dates', () => {
  it('round-trips gzip compression and falls back cleanly on uncompressed data', async () => {
    const sample = JSON.stringify({ hello: 'DhanVeda', items: Array.from({ length: 100 }, (_, i) => i) });
    const { bytes, compressed } = await gzipCompress(sample);
    expect(compressed).toBe(true);
    expect(bytes.length).toBeLessThan(sample.length);

    const restored = await gzipDecompress(bytes);
    expect(restored).toBe(sample);

    // Uncompressed legacy fallback
    const rawBytes = new TextEncoder().encode(sample);
    expect(await gzipDecompress(rawBytes)).toBe(sample);
  });

  it('encrypts/decrypts via PBKDF2 + AES-256-GCM and rejects wrong passphrase', async () => {
    const secret = JSON.stringify({ netWorth: 1234567, currency: 'INR' });
    const envelope = await encryptPayload(secret, 'correct-horse-99', { compress: true });
    expect(envelope.magic).toBe('DHANVEDA_E2E_V1');
    expect(envelope.alg).toBe('AES-256-GCM');

    const decrypted = await decryptPayload(envelope, 'correct-horse-99');
    expect(decrypted).toBe(secret);

    await expect(decryptPayload(envelope, 'wrong-passphrase')).rejects.toThrow(/passphrase/i);
  });

  it('encodes and decodes sync payloads transparently (gzip and encrypted)', async () => {
    const payload: SyncPayload = {
      version: 4,
      deviceId: 'dev-a',
      lastModified: '2026-12-29T00:00:00Z',
      stores: {
        transactions: [],
        categories: [],
        budgets: [],
        emergencyFund: { id: 'current', targetMonths: 6, currentSaved: 0, contributions: [] },
        investments: [],
        dreams: [],
        aiSettings: { id: 'current', provider: 'gemini', model: 'gemini-2.5-flash' },
        aiReports: [],
        userPreferences: { id: 'general', darkMode: false, notRecurringTxIds: [] },
        contacts: [],
        settlements: [],
      },
      tombstones: [],
    };

    const encodedPlain = await encodeSyncPayload(payload);
    const plainBytes =
      typeof encodedPlain.body === 'string'
        ? new TextEncoder().encode(encodedPlain.body)
        : new Uint8Array(encodedPlain.body as ArrayBuffer);
    const decodedPlain = await decodeSyncResponse(plainBytes);
    expect(decodedPlain?.deviceId).toBe('dev-a');

    const encodedEnc = await encodeSyncPayload(payload, 'vault-pass-42');
    const encBytes = new TextEncoder().encode(encodedEnc.body as string);
    const decodedEnc = await decodeSyncResponse(encBytes, 'vault-pass-42');
    expect(decodedEnc?.deviceId).toBe('dev-a');
    await expect(decodeSyncResponse(encBytes, 'bad-pass')).rejects.toThrow(/passphrase/i);
  });

  it('merges records using LWW timestamps and respects tombstones', () => {
    const localTxs: Transaction[] = [
      {
        id: 't1',
        date: '2026-12-01',
        amount: 500,
        type: 'debit',
        category: 'Food',
        paymentMethod: 'UPI',
        description: 'Local newer',
        source: 'manual',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T12:00:00Z',
      },
      {
        id: 't2',
        date: '2026-12-02',
        amount: 300,
        type: 'debit',
        category: 'Food',
        paymentMethod: 'UPI',
        description: 'Deleted remotely',
        source: 'manual',
        createdAt: '2026-12-02T10:00:00Z',
        updatedAt: '2026-12-02T10:00:00Z',
      },
    ];
    const remoteTxs: Transaction[] = [
      {
        id: 't1',
        date: '2026-12-01',
        amount: 450,
        type: 'debit',
        category: 'Food',
        paymentMethod: 'UPI',
        description: 'Remote older',
        source: 'manual',
        createdAt: '2026-12-01T10:00:00Z',
        updatedAt: '2026-12-01T11:00:00Z',
      },
    ];
    const tombstones = new Map<string, TombstoneRecord>([
      [
        'transactions:t2',
        { id: 't2', store: 'transactions', deletedAt: '2026-12-02T11:00:00Z' },
      ],
    ]);

    const merged = mergeArrayStoreLWW('transactions', localTxs, remoteTxs, tombstones, 'dev-a', 'dev-b');
    expect(merged).toHaveLength(1);
    expect(merged[0].id).toBe('t1');
    expect(merged[0].description).toBe('Local newer');
  });

  it('throws PreconditionFailedError when PATCH receives 412 and sends If-Match header', async () => {
    const service = new DriveSyncService();
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('spaces=appDataFolder')) {
        return new Response(
          JSON.stringify({ files: [{ id: 'file-123', name: 'dhanveda-sync.json', headRevisionId: 'etag-1' }] }),
          { status: 200 }
        );
      }
      if (init?.method === 'PATCH') {
        const hdrs = init.headers as Record<string, string>;
        expect(hdrs['If-Match']).toBe('etag-1');
        return new Response('Precondition Failed', { status: 412 });
      }
      return new Response('{}', { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    try {
      const payload: SyncPayload = {
        version: 4,
        deviceId: 'dev-a',
        lastModified: '2026-12-29T00:00:00Z',
        stores: {
          transactions: [],
          categories: [],
          budgets: [],
          emergencyFund: { id: 'current', targetMonths: 6, currentSaved: 0, contributions: [] },
          investments: [],
          dreams: [],
          aiSettings: { id: 'current', provider: 'gemini', model: 'gemini-2.5-flash' },
          aiReports: [],
          userPreferences: { id: 'general', darkMode: false, notRecurringTxIds: [] },
          contacts: [],
          settlements: [],
        },
        tombstones: [],
      };
      await expect(service.uploadSyncFile(payload, 'token-1')).rejects.toBeInstanceOf(
        PreconditionFailedError
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('clamps recurring month-end dates properly across leap/non-leap Feb and 30-day months', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(clampDayOfMonth(2024, 2, 31)).toBe(29);
    expect(clampDayOfMonth(2024, 2, 29)).toBe(29);

    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(clampDayOfMonth(2026, 2, 31)).toBe(28);
    expect(clampDayOfMonth(2026, 2, 29)).toBe(28);

    expect(clampDayOfMonth(2026, 4, 31)).toBe(30);
    expect(clampDayOfMonth(2026, 6, 31)).toBe(30);
    expect(clampDayOfMonth(2026, 12, 31)).toBe(31);
  });

  it('hashes PIN deterministically with salt using SHA-256', async () => {
    const salt = generateSaltHex(16);
    const h1 = await hashPinWithSalt('1234', salt);
    const h2 = await hashPinWithSalt('1234', salt);
    const h3 = await hashPinWithSalt('9999', salt);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
