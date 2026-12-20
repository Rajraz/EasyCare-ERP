/**
 * Standard payment terms offered on every new purchase order.
 * Kept in one place so pharmacy procurement and finance stay in sync.
 */
export const PAYMENT_TERMS_OPTIONS = [
  'Immediate / Advance',
  'Payment on Delivery',
  '15 Days Net',
  '30 Days Net',
  '45 Days Net',
  '60 Days Net',
  '90 Days Net',
] as const;

export const DEFAULT_PAYMENT_TERM = '30 Days Net';
