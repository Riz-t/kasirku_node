import { z } from 'zod';
import {
  AUDIT_ACTIONS,
  DISCOUNT_TYPES,
  PAYMENT_METHODS,
  ROLES,
  TRANSACTION_STATUSES,
  type AuditAction,
  type DiscountType,
  type PaymentMethod,
  type Role,
  type TransactionStatus,
} from '../constants/index.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi').max(64),
  password: z.string().min(1, 'Password wajib diisi').max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  sortBy: z.string().trim().max(50).optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Nama wajib diisi').max(120),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi').max(128),
  newPassword: z.string().min(6, 'Password baru minimal 6 karakter').max(128),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(64)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau strip'),
  name: z.string().trim().min(1, 'Nama wajib diisi').max(120),
  password: z.string().min(6, 'Password minimal 6 karakter').max(128),
  role: z.enum(ROLES),
  isActive: z.boolean().default(true),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama wajib diisi').max(120).optional(),
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diubah',
  });
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({
  newPassword: z.string().min(6, 'Password baru minimal 6 karakter').max(128),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const usersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(ROLES).optional(),
  isActive: z.enum(['true', 'false']).optional(),
});
export type UsersQuery = z.infer<typeof usersQuerySchema>;

export const auditLogsQuerySchema = paginationQuerySchema.extend({
  actorUserId: z.coerce.number().int().positive().optional(),
  action: z.enum(AUDIT_ACTIONS).optional(),
  entityType: z.string().trim().max(50).optional(),
  startDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
  endDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
});
export type AuditLogsQuery = z.infer<typeof auditLogsQuerySchema>;

export const storeSettingsSchema = z.object({
  storeName: z.string().trim().min(1, 'Nama toko wajib diisi').max(120),
  storeAddress: z.string().trim().max(500).nullable().optional(),
  storePhone: z.string().trim().max(40).nullable().optional(),
  receiptFooter: z.string().trim().max(500).nullable().optional(),
  defaultTaxEnabled: z.boolean().default(false),
  defaultTaxRate: z.coerce.number().int().min(0).max(100).default(0),
});
export type StoreSettingsInput = z.infer<typeof storeSettingsSchema>;

export const pricingInputSchema = z.object({
  subtotal: z.coerce.number().int().min(0),
  discountType: z.enum(DISCOUNT_TYPES).default('NONE'),
  discountValue: z.coerce.number().int().min(0).default(0),
  taxEnabled: z.boolean().default(false),
  taxRate: z.coerce.number().int().min(0).max(100).default(0),
});
export type PricingInput = z.infer<typeof pricingInputSchema>;

// Shared DTO types
export interface AuthUser {
  id: number;
  username: string;
  name: string;
  role: Role;
}

export interface UserListItem extends AuthUser {
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSettingsDto {
  id: number;
  storeName: string;
  storeAddress: string | null;
  storePhone: string | null;
  receiptFooter: string | null;
  defaultTaxEnabled: boolean;
  defaultTaxRate: number;
  updatedAt?: string;
}

export interface AuditLogItem {
  id: number;
  actorUserId: number | null;
  actorUsername: string;
  action: AuditAction | string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

// ============================================================
// Fase 3: Categories, Suppliers, Products & Universal Search
// ============================================================

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Nama kategori wajib diisi').max(100),
});
export type CreateCategoryInput = z.infer<typeof createCategorySchema>;

export const updateCategorySchema = createCategorySchema;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export interface CategoryDto {
  id: number;
  name: string;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export const createSupplierSchema = z.object({
  name: z.string().trim().min(1, 'Nama supplier wajib diisi').max(150),
  phone: optionalTrimmedString(40),
  address: optionalTrimmedString(500),
  notes: optionalTrimmedString(1000),
});
export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;

export const updateSupplierSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama supplier wajib diisi').max(150).optional(),
    phone: optionalTrimmedString(40),
    address: optionalTrimmedString(500),
    notes: optionalTrimmedString(1000),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diubah',
  });
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;

export const suppliersQuerySchema = paginationQuerySchema;
export type SuppliersQuery = z.infer<typeof suppliersQuerySchema>;

export interface SupplierOptionDto {
  id: number;
  name: string;
}

export interface SupplierDto {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'Nama produk wajib diisi').max(180),
  categoryId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().positive().nullable().optional(),
  ),
  kodeHarga: optionalTrimmedString(64),
  barcode: optionalTrimmedString(100),
  hargaBeli: z.coerce.number().int().min(0, 'Harga beli tidak boleh negatif').default(0),
  hargaJual: z.coerce.number().int().min(0, 'Harga jual tidak boleh negatif'),
  stock: z.coerce.number().int().min(0, 'Stok tidak boleh negatif').default(0),
});
export type CreateProductInput = z.infer<typeof createProductSchema>;

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(1, 'Nama produk wajib diisi').max(180).optional(),
    categoryId: z.preprocess(
      (v) => (v === '' ? null : v),
      z.coerce.number().int().positive().nullable().optional(),
    ),
    kodeHarga: optionalTrimmedString(64),
    barcode: optionalTrimmedString(100),
    hargaBeli: z.coerce.number().int().min(0, 'Harga beli tidak boleh negatif').optional(),
    hargaJual: z.coerce.number().int().min(0, 'Harga jual tidak boleh negatif').optional(),
    stock: z.coerce.number().int().min(0, 'Stok tidak boleh negatif').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diubah',
  });
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

export const productsQuerySchema = paginationQuerySchema.extend({
  categoryId: z.coerce.number().int().positive().optional(),
  stockStatus: z.enum(['all', 'low', 'out', 'available']).default('all'),
  hasBarcode: z.enum(['all', 'yes', 'no']).default('all'),
});
export type ProductsQuery = z.infer<typeof productsQuerySchema>;

export const productLookupQuerySchema = z.object({
  code: z.string().trim().min(1, 'Kode wajib diisi').max(100),
  includeZeroStock: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v !== 'false'),
});

export interface ProductDto {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  kodeHarga: string | null;
  barcode: string | null;
  hargaBeli: number;
  hargaJual: number;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

export type ProductLookupMatchType =
  | 'BARCODE'
  | 'KODE_HARGA_SINGLE'
  | 'KODE_HARGA_MULTIPLE'
  | 'NONE';

export interface ProductLookupResponse {
  matchType: ProductLookupMatchType;
  items: ProductDto[];
}

export interface SearchTransactionItem {
  id: number;
  invoiceNumber: string;
  grandTotal: number;
  status: TransactionStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
}

export interface SearchPurchaseItem {
  id: number;
  purchaseNumber: string;
  supplierName: string | null;
  totalAmount: number;
  createdAt: string;
}

export interface UniversalSearchResponse {
  products: ProductDto[];
  transactions: SearchTransactionItem[];
  purchases: SearchPurchaseItem[];
  suppliers: SupplierOptionDto[];
}

// ============================================================
// Fase 4: POS Transactions, Hold Cart & Void
// ============================================================

export const createTransactionItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  qty: z.coerce.number().int().min(1, 'Kuantitas minimal 1'),
});
export type CreateTransactionItemInput = z.infer<typeof createTransactionItemSchema>;

export const createTransactionSchema = z.object({
  items: z.array(createTransactionItemSchema).min(1, 'Keranjang tidak boleh kosong'),
  discountType: z.enum(DISCOUNT_TYPES).default('NONE'),
  discountValue: z.coerce.number().int().min(0).default(0),
  taxEnabled: z.boolean().default(false),
  taxRate: z.coerce.number().int().min(0).max(100).default(0),
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentRef: optionalTrimmedString(120),
  paidAmount: z.coerce.number().int().min(0).default(0),
});
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

export const voidTransactionSchema = z.object({
  reason: z.string().trim().min(3, 'Alasan void minimal 3 karakter').max(500),
});
export type VoidTransactionInput = z.infer<typeof voidTransactionSchema>;

export const transactionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['all', ...TRANSACTION_STATUSES]).default('all'),
  paymentMethod: z.enum(['all', ...PAYMENT_METHODS]).default('all'),
  startDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
  endDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
});
export type TransactionsQuery = z.infer<typeof transactionsQuerySchema>;

export const createHeldCartSchema = z.object({
  label: optionalTrimmedString(120),
  discountType: z.enum(DISCOUNT_TYPES).default('NONE'),
  discountValue: z.coerce.number().int().min(0).default(0),
  taxEnabled: z.boolean().default(false),
  taxRate: z.coerce.number().int().min(0).max(100).default(0),
  items: z.array(createTransactionItemSchema).min(1, 'Keranjang tidak boleh kosong'),
});
export type CreateHeldCartInput = z.infer<typeof createHeldCartSchema>;

export interface TransactionItemDto {
  id: number;
  productId: number;
  productName: string;
  productBarcode: string | null;
  productKodeHarga: string | null;
  unitCost: number;
  unitPrice: number;
  qty: number;
  subtotal: number;
}

export interface TransactionListItem {
  id: number;
  invoiceNumber: string;
  cashierId: number;
  cashierName: string;
  status: TransactionStatus;
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentRef: string | null;
  paidAmount: number;
  changeAmount: number;
  itemCount: number;
  createdAt: string;
}

export interface TransactionDetailDto extends TransactionListItem {
  voidReason: string | null;
  voidedByName: string | null;
  voidedAt: string | null;
  items: TransactionItemDto[];
  store: Pick<
    StoreSettingsDto,
    'storeName' | 'storeAddress' | 'storePhone' | 'receiptFooter'
  >;
}

export interface HeldCartSummaryDto {
  id: number;
  label: string | null;
  createdByUserId: number;
  createdByName: string;
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  itemCount: number;
  totalQty: number;
  estimatedSubtotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResumedHeldCartItem {
  product: ProductDto;
  qty: number;
}

export interface HeldCartResumeResponse {
  label: string | null;
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
  items: ResumedHeldCartItem[];
  warnings: string[];
}

// ============================================================
// Fase 5: Purchases (Stok Masuk)
// ============================================================

export const createPurchaseItemSchema = z.object({
  productId: z.coerce.number().int().positive(),
  qty: z.coerce.number().int().min(1, 'Kuantitas minimal 1'),
  unitCost: z.coerce.number().int().min(0, 'Harga beli tidak boleh negatif'),
});
export type CreatePurchaseItemInput = z.infer<typeof createPurchaseItemSchema>;

export const createPurchaseSchema = z.object({
  supplierId: z.preprocess(
    (v) => (v === '' || v === undefined ? null : v),
    z.coerce.number().int().positive().nullable().optional(),
  ),
  notes: optionalTrimmedString(1000),
  items: z.array(createPurchaseItemSchema).min(1, 'Minimal 1 item pembelian'),
});
export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;

export const purchasesQuerySchema = paginationQuerySchema.extend({
  supplierId: z.coerce.number().int().positive().optional(),
  startDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
  endDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
});
export type PurchasesQuery = z.infer<typeof purchasesQuerySchema>;

export interface PurchaseItemDto {
  id: number;
  productId: number;
  productName: string;
  productBarcode: string | null;
  productKodeHarga: string | null;
  unitCost: number;
  qty: number;
  subtotal: number;
}

export interface PurchaseListItem {
  id: number;
  purchaseNumber: string;
  supplierId: number | null;
  supplierName: string | null;
  createdById: number;
  createdByName: string;
  notes: string | null;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
}

export interface PurchaseDetailDto extends PurchaseListItem {
  items: PurchaseItemDto[];
  store: Pick<
    StoreSettingsDto,
    'storeName' | 'storeAddress' | 'storePhone' | 'receiptFooter'
  >;
}

// ============================================================
// Fase 7: Dashboard & Reports (WITA)
// ============================================================

export const reportQuerySchema = z.object({
  startDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
  endDate: z.string().regex(ISO_DATE_RE, 'Format tanggal harus YYYY-MM-DD').optional(),
});
export type ReportQuery = z.infer<typeof reportQuerySchema>;

export interface DashboardKpisDto {
  salesTodayAmount: number;
  transactionsTodayCount: number;
  salesMonthAmount: number;
  purchasesMonthAmount: number;
}

export interface DashboardSalesDayDto {
  date: string; // YYYY-MM-DD WITA
  label: string; // DD/MM
  totalAmount: number;
  transactionCount: number;
}

export interface DashboardLowStockItem {
  id: number;
  name: string;
  barcode: string | null;
  kodeHarga: string | null;
  stock: number;
}

export interface DashboardSummaryDto {
  witaDate: string;
  kpis: DashboardKpisDto;
  salesLast7Days: DashboardSalesDayDto[];
  lowStockProducts: DashboardLowStockItem[];
  lowStockTotalCount: number;
  recentTransactions: TransactionListItem[];
}

export interface SalesReportSummaryDto {
  activeCount: number;
  subtotalTotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  voidedCount: number;
  voidedAmount: number;
  byPaymentMethod: Record<PaymentMethod, number>;
}

export interface SalesReportDto {
  startDate: string;
  endDate: string;
  summary: SalesReportSummaryDto;
  items: TransactionListItem[];
}

export interface PurchasesReportSummaryDto {
  purchaseCount: number;
  totalQty: number;
  totalAmount: number;
}

export interface PurchasesReportDto {
  startDate: string;
  endDate: string;
  summary: PurchasesReportSummaryDto;
  items: Array<PurchaseListItem & { totalQty: number }>;
}
