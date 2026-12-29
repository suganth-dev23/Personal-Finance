/**
 * Local-First Cryptographic & Compression Utilities (Web Crypto + CompressionStream)
 * - Gzip compression / decompression with transparent uncompressed fallback
 * - Optional E2E encryption using PBKDF2-SHA256 (100,000 iterations) + AES-256-GCM
 * - Salted SHA-256 PIN hashing for shoulder-surfing PIN lock veil
 */

const ENVELOPE_MAGIC = 'DHANVEDA_E2E_V1';
const PBKDF2_ITERATIONS = 100000;

export interface EncryptedEnvelope {
  magic: typeof ENVELOPE_MAGIC;
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iter: number;
  salt: string; // base64
  iv: string; // base64
  ct: string; // base64
  compressed: boolean;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function gzipCompress(input: string): Promise<{ bytes: Uint8Array; compressed: boolean }> {
  const raw = new TextEncoder().encode(input);
  if (typeof CompressionStream === 'undefined') {
    return { bytes: raw, compressed: false };
  }
  const stream = new CompressionStream('gzip');
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(raw)).then(() => writer.close());
  const buf = await new Response(stream.readable).arrayBuffer();
  await writePromise;
  return { bytes: new Uint8Array(buf), compressed: true };
}

export async function gzipDecompress(bytes: Uint8Array): Promise<string> {
  // Check gzip magic header 0x1f 0x8b
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip || typeof DecompressionStream === 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  const stream = new DecompressionStream('gzip');
  const writer = stream.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(bytes)).then(() => writer.close());
  const buf = await new Response(stream.readable).arrayBuffer();
  await writePromise;
  return new TextDecoder().decode(buf);
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return v.magic === ENVELOPE_MAGIC && typeof v.salt === 'string' && typeof v.iv === 'string' && typeof v.ct === 'string';
}

export async function encryptPayload(
  plaintext: string,
  passphrase: string,
  options?: { compress?: boolean }
): Promise<EncryptedEnvelope> {
  if (!passphrase || passphrase.length < 4) {
    throw new Error('Sync passphrase must be at least 4 characters.');
  }
  const compress = options?.compress ?? true;
  const payloadBytes = compress
    ? await gzipCompress(plaintext)
    : { bytes: new TextEncoder().encode(plaintext), compressed: false };

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, PBKDF2_ITERATIONS);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(payloadBytes.bytes)
  );

  return {
    magic: ENVELOPE_MAGIC,
    alg: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256',
    iter: PBKDF2_ITERATIONS,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ct: bytesToBase64(new Uint8Array(cipherBuf)),
    compressed: payloadBytes.compressed,
  };
}

export async function decryptPayload(
  envelope: EncryptedEnvelope,
  passphrase: string
): Promise<string> {
  if (!passphrase) {
    throw new Error('Sync passphrase required to decrypt Google Drive snapshot.');
  }
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ct = base64ToBytes(envelope.ct);
  const key = await deriveAesKey(passphrase, salt, envelope.iter || PBKDF2_ITERATIONS);

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ct)
    );
  } catch {
    throw new Error('Invalid sync passphrase — unable to decrypt snapshot.');
  }

  const plainBytes = new Uint8Array(plainBuf);
  if (envelope.compressed) {
    return gzipDecompress(plainBytes);
  }
  return new TextDecoder().decode(plainBytes);
}

/**
 * Computes a salted SHA-256 hex digest for optional local PIN lock veil.
 */
export async function hashPinWithSalt(pin: string, saltHex: string): Promise<string> {
  const input = new TextEncoder().encode(`${saltHex}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
