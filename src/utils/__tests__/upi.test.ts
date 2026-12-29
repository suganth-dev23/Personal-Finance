import { describe, expect, it } from 'vitest';
import { buildUpiDeepLink, isValidUpiId } from '../upiHelpers';
import { generateQRMatrix } from '../qrCode';

describe('UPI Deep Links & Inline QR Code Generator', () => {
  it('validates UPI IDs accurately', () => {
    expect(isValidUpiId('rahul@okhdfcbank')).toBe(true);
    expect(isValidUpiId('priya.sharma-1@ybl')).toBe(true);
    expect(isValidUpiId('')).toBe(false);
    expect(isValidUpiId('not-a-upi-id')).toBe(false);
    expect(isValidUpiId('a@1')).toBe(false);
  });

  it('safely URL-encodes spaces and special characters in upi://pay links', () => {
    const link = buildUpiDeepLink({
      upiId: 'rahul.k@okaxis',
      name: 'Rahul & Priya (Flat #3)',
      amount: 1250.5,
      note: 'DhanVeda Settlement',
    });
    expect(link).not.toBeNull();
    expect(link).toBe(
      'upi://pay?pa=rahul.k%40okaxis&pn=Rahul%20%26%20Priya%20(Flat%20%233)&am=1250.50&cu=INR&tn=DhanVeda+Settlement'
    );
  });

  it('returns null when upiId is empty/invalid or amount is non-positive', () => {
    expect(buildUpiDeepLink({ upiId: '', name: 'Amit', amount: 500 })).toBeNull();
    expect(buildUpiDeepLink({ upiId: 'invalid', name: 'Amit', amount: 500 })).toBeNull();
    expect(buildUpiDeepLink({ upiId: 'amit@upi', name: 'Amit', amount: 0 })).toBeNull();
  });

  it('generates a valid QR matrix with finder patterns for a UPI deep link', () => {
    const link = buildUpiDeepLink({
      upiId: 'amit@okicici',
      name: 'Amit',
      amount: 500,
    })!;
    const matrix = generateQRMatrix(link);
    expect(matrix).not.toBeNull();
    const size = matrix!.length;
    expect(size).toBeGreaterThanOrEqual(21);
    expect(matrix!.every((row) => row.length === size)).toBe(true);
    // Top-left finder corners must be dark
    expect(matrix![0][0]).toBe(true);
    expect(matrix![0][6]).toBe(true);
    expect(matrix![6][0]).toBe(true);
    expect(matrix![3][3]).toBe(true);
  });
});
