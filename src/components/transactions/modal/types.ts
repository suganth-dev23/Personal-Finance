import { Contact, OwedDirection, PaymentMethod } from '../../../types/finance';

export type TransactionTab = 'expense' | 'income' | 'transfer';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Credit Card',
  'Debit Card',
  'Net Banking',
  'Bank Transfer',
  'Cash',
  'Cheque',
  'Wallet',
  'Other',
];

export interface SplitRowState {
  id: string;
  contactId?: string;
  label?: string;
  amount: number;
  rawInput?: string;
  direction: OwedDirection;
  settled: boolean;
  settledAmount?: number;
  linkedTransactionId?: string;
  isPinned: boolean;
}

export interface MatchingRepaymentContact {
  contact: Contact;
  isOwedToMe: boolean;
}
