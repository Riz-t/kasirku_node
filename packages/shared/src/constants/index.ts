export const ROLES = ['ADMIN', 'KASIR'] as const;
export type Role = (typeof ROLES)[number];

export const PAYMENT_METHODS = ['TUNAI', 'QRIS', 'TRANSFER', 'DEBIT'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DISCOUNT_TYPES = ['NONE', 'NOMINAL', 'PERCENT'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const TRANSACTION_STATUSES = ['COMPLETED', 'VOIDED'] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const SEQUENCE_TYPES = ['TRX', 'PB'] as const;
export type SequenceType = (typeof SEQUENCE_TYPES)[number];

export const AUDIT_ACTIONS = [
  'AUTH_LOGIN',
  'AUTH_LOGIN_FAILED',
  'AUTH_LOGOUT',
  'TRANSACTION_VOID',
  'PRODUCT_SOFT_DELETE',
  'PRODUCT_PRICE_CHANGE',
  'CATEGORY_DELETE',
  'SUPPLIER_SOFT_DELETE',
  'USER_CREATE',
  'USER_UPDATE_ROLE_STATUS',
  'USER_RESET_PASSWORD',
  'USER_SOFT_DELETE',
  'PASSWORD_CHANGE',
  'STORE_SETTINGS_UPDATE',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const LOW_STOCK_THRESHOLD = 10;
export const WITA_TIMEZONE = 'Asia/Makassar';
export const WITA_OFFSET_HOURS = 8;
export const QUICK_PAY_INCREMENTS = [10000, 20000, 50000, 100000] as const;
export const HID_MAX_INTER_KEY_MS = 50;
export const HID_MIN_LENGTH = 3;
export const CAMERA_POS_COOLDOWN_MS = 1200;
export const SEARCH_DEBOUNCE_MS = 500;
export const RECEIPT_LINE_WIDTH = 32;
