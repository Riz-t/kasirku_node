import { z } from 'zod';
import { DISCOUNT_TYPES } from '../constants/index.js';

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
