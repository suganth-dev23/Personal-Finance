import type { SyncPayload } from '../types/finance';
import {
  decryptPayload,
  encryptPayload,
  gzipCompress,
  gzipDecompress,
  isEncryptedEnvelope,
} from '../utils/crypto';

export interface EncodedSyncBody {
  body: BodyInit;
  contentType: string;
}

/**
 * Encodes a SyncPayload for upload:
 * - If a sync passphrase is set, encrypts with PBKDF2 + AES-256-GCM (compressed inside).
 * - Otherwise compresses with native CompressionStream('gzip') when available.
 */
export async function encodeSyncPayload(
  payload: SyncPayload,
  passphrase?: string | null
): Promise<EncodedSyncBody> {
  const json = JSON.stringify(payload);
  if (passphrase && passphrase.trim().length >= 4) {
    const envelope = await encryptPayload(json, passphrase.trim(), { compress: true });
    return {
      body: JSON.stringify(envelope),
      contentType: 'application/json',
    };
  }
  const { bytes, compressed } = await gzipCompress(json);
  if (compressed) {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return {
      body: copy.buffer,
      contentType: 'application/gzip',
    };
  }
  return {
    body: json,
    contentType: 'application/json',
  };
}

/**
 * Decodes a downloaded Drive snapshot transparently supporting:
 * - Legacy uncompressed JSON
 * - Native gzip-compressed JSON (magic 0x1f 0x8b)
 * - E2E-encrypted AES-256-GCM JSON envelope
 */
export async function decodeSyncResponse(
  bytes: Uint8Array,
  passphrase?: string | null
): Promise<SyncPayload | null> {
  const text = await gzipDecompress(bytes);
  const parsed: unknown = JSON.parse(text);
  if (isEncryptedEnvelope(parsed)) {
    const decryptedJson = await decryptPayload(parsed, passphrase?.trim() ?? '');
    return JSON.parse(decryptedJson) as SyncPayload;
  }
  return parsed as SyncPayload;
}
