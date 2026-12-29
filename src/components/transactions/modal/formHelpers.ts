import { Category, Contact, PaymentMethod, Transaction, TransactionType } from '../../../types/finance';
import { suggestCategory } from '../../../utils/categoryMatcher';
import { sanitizeDateString } from '../../../utils/date';
import {
  MAX_AMOUNT,
  MIN_AMOUNT,
  MIN_DATE_STRING,
  getMaxDateString,
  isValidAmount,
  isValidDate,
  roundMoney,
} from '../../../utils/validation';
import { MatchingRepaymentContact, TransactionTab } from './types';

export interface ValidationError {
  title: string;
  message: string;
}

export function getInitialTab(initialTransaction?: Transaction | null): TransactionTab {
  if (initialTransaction) {
    if (initialTransaction.type === 'credit') return 'income';
    if (
      initialTransaction.kind === 'transfer' ||
      (initialTransaction.paymentMethod === 'Bank Transfer' &&
        (initialTransaction.category.toLowerCase().includes('transfer') ||
          initialTransaction.category === 'Others' ||
          initialTransaction.description.toLowerCase().includes('transfer')))
    ) {
      return 'transfer';
    }
    return 'expense';
  }
  return 'expense';
}

export function getTabTransition(
  newTab: TransactionTab,
  categories: Category[],
  currentCategory: string,
  currentPaymentMethod: PaymentMethod,
  currentDescription: string
): {
  type: TransactionType;
  category?: string;
  paymentMethod?: PaymentMethod;
  description?: string;
} {
  if (newTab === 'expense') {
    const curCat = categories.find((c) => c.name.toLowerCase() === currentCategory.toLowerCase());
    const nextCategory =
      !curCat || curCat.type === 'income'
        ? categories.find((c) => c.type === 'expense')?.name || 'Food & Dining'
        : undefined;
    return {
      type: 'debit',
      category: nextCategory,
      paymentMethod: currentPaymentMethod === 'Bank Transfer' ? 'UPI' : undefined,
    };
  }
  if (newTab === 'income') {
    const curCat = categories.find((c) => c.name.toLowerCase() === currentCategory.toLowerCase());
    const nextCategory =
      !curCat || curCat.type === 'expense'
        ? categories.find((c) => c.type === 'income')?.name || 'Salary & Income'
        : undefined;
    return { type: 'credit', category: nextCategory };
  }
  const bothCat =
    categories.find((c) => c.name === 'Others') || categories.find((c) => c.type === 'both');
  return {
    type: 'debit',
    category: bothCat ? bothCat.name : 'Others',
    paymentMethod: 'Bank Transfer',
    description: !currentDescription.trim() ? 'Account Transfer' : undefined,
  };
}

export function getCategoryMatch(
  description: string,
  categories: Category[],
  skipLowConfidence: boolean
): { category: string; suggestedType?: TransactionType } | null {
  if (!description) return null;
  const match = suggestCategory(description);
  if (skipLowConfidence && (!match.category || match.confidence === 'low')) {
    return null;
  }
  const found = categories.find((c) => c.name.toLowerCase() === match.category.toLowerCase());
  if (!found) return null;
  return { category: found.name, suggestedType: match.suggestedType };
}

export function getPersonSuggestions(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  transactions.forEach((t) => {
    if (t.person && t.person.trim()) set.add(t.person.trim());
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
}

export function findMatchingRepaymentContact(
  contacts: Contact[],
  balanceMap: Map<string, number>,
  type: TransactionType,
  numAmount: number
): MatchingRepaymentContact | null {
  if (numAmount <= 0) return null;
  for (const contact of contacts) {
    const bal = balanceMap.get(contact.id) || 0;
    if (type === 'credit' && bal > 0 && Math.abs(bal - numAmount) < 0.01) {
      return { contact, isOwedToMe: true };
    }
    if (type === 'debit' && bal < 0 && Math.abs(Math.abs(bal) - numAmount) < 0.01) {
      return { contact, isOwedToMe: false };
    }
  }
  return null;
}

export function validateAmountField(
  amount: string
): { error: ValidationError } | { finalAmount: number } {
  const parsedAmount = parseFloat(amount);
  if (isNaN(parsedAmount) || !isValidAmount(parsedAmount)) {
    return {
      error: {
        title: 'Invalid Amount',
        message: `Please enter a valid amount between ₹${MIN_AMOUNT} and ₹${MAX_AMOUNT.toLocaleString('en-IN')}`,
      },
    };
  }
  return { finalAmount: roundMoney(parsedAmount) };
}

export function validateDateField(
  date: string
): { error: ValidationError } | { sanitizedDate: string } {
  const sanitizedDate = sanitizeDateString(date);
  if (!sanitizedDate || !isValidDate(sanitizedDate)) {
    return {
      error: {
        title: 'Invalid Date',
        message: `Please enter a valid date between ${MIN_DATE_STRING} and ${getMaxDateString()}`,
      },
    };
  }
  return { sanitizedDate };
}

export function validateCategoryField(category: string): ValidationError | null {
  if (!category || !category.trim()) {
    return { title: 'Missing Category', message: 'Please select a valid category' };
  }
  return null;
}
