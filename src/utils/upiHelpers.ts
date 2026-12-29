export interface UpiPaymentParams {
  upiId: string;
  name: string;
  amount: number;
  note?: string;
}

const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(value: string | undefined | null): boolean {
  if (!value) return false;
  return UPI_ID_REGEX.test(value.trim());
}

/**
 * Generates a safely URL-encoded NPCI UPI deep link (`upi://pay?...`).
 * Returns null if `upiId` is missing/invalid or `amount <= 0`.
 */
export function buildUpiDeepLink({
  upiId,
  name,
  amount,
  note = 'DhanVeda Settlement',
}: UpiPaymentParams): string | null {
  const cleanPa = (upiId ?? '').trim();
  if (!cleanPa || !isValidUpiId(cleanPa)) return null;
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const cleanPn = (name ?? '').trim() || 'Contact';
  const formattedAmount = amount.toFixed(2);
  const cleanTn = (note ?? '').trim() || 'DhanVeda Settlement';

  // Encode components explicitly so spaces, &, +, /, ?, # never corrupt query params
  const params = [
    `pa=${encodeURIComponent(cleanPa)}`,
    `pn=${encodeURIComponent(cleanPn)}`,
    `am=${encodeURIComponent(formattedAmount)}`,
    'cu=INR',
    `tn=${encodeURIComponent(cleanTn).replace(/%20/g, '+')}`,
  ];
  return `upi://pay?${params.join('&')}`;
}
