import type { Category, PaymentMethod, TransactionType } from '../types/finance';
import { suggestCategory } from './categoryMatcher';

export interface ParsedQuickAdd {
  amount: number;
  description: string;
  category: string;
  type: TransactionType;
  paymentMethod: PaymentMethod;
}

const INCOME_KEYWORDS = /\b(salary|income|dividend|refund|cashback|bonus|interest|freelance|received|credited)\b/i;
const CASH_KEYWORDS = /\bcash\b/i;
const CARD_KEYWORDS = /\b(cc|card|credit)\b/i;

/**
 * Fast regex natural-language parser for Command Palette quick-add.
 * Examples:
 *  - "640 swiggy food" -> ₹640 debit, "Swiggy Food", Food & Dining
 *  - "spent 1200 uber cab cc" -> ₹1200 debit, "Uber Cab", Credit Card
 *  - "salary 85000" -> ₹85000 credit, "Salary", Salary & Income
 */
export function parseNaturalLanguageTransaction(
  rawInput: string,
  categories: readonly Category[] = []
): ParsedQuickAdd | null {
  const input = rawInput.trim();
  if (!input || input.length < 3) return null;

  // Match an amount either at start, after currency symbol/verbs, or at end (e.g. "salary 85000")
  const amountRegex = /(?:₹|rs\.?|inr)?\s*(\d{1,9}(?:,\d{2,3})*(?:\.\d{1,2})?)/i;
  const match = amountRegex.exec(input);
  if (!match) return null;

  const amountStr = match[1].replace(/,/g, '');
  const amount = parseFloat(amountStr);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 100000000) return null;

  // Require at least one alphabetic word alongside the number so pure numbers don't trigger quick-add
  const remainder = input
    .replace(match[0], ' ')
    .replace(/\b(spent|paid|logged|add|for|on|rs\.?|inr|via|using|from)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!/[a-zA-Z]{2,}/.test(remainder)) return null;

  const isIncome = INCOME_KEYWORDS.test(input);
  const type: TransactionType = isIncome ? 'credit' : 'debit';

  const paymentMethod: PaymentMethod = CASH_KEYWORDS.test(remainder)
    ? 'Cash'
    : CARD_KEYWORDS.test(remainder)
    ? 'Credit Card'
    : 'UPI';

  // Strip trailing payment hint words from display description
  const cleanDesc = remainder
    .replace(/\b(cash|cc|upi)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const description = (cleanDesc || remainder)
    .split(' ')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');

  const suggested = suggestCategory(description);
  let category = suggested.category || (isIncome ? 'Salary & Income' : 'Others');
  if (categories.length > 0) {
    const exactCat = categories.find(
      (c) => c.name.toLowerCase() === category.toLowerCase()
    );
    if (exactCat) {
      category = exactCat.name;
    } else if (isIncome) {
      category = categories.find((c) => c.type === 'income')?.name || category;
    }
  }

  return { amount, description, category, type, paymentMethod };
}
