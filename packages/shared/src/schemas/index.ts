import { z } from 'zod';
import { AUDIT_ACTIONS, DISCOUNT_TYPES, ROLES, type AuditAction, type Role } from '../constants/index.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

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
