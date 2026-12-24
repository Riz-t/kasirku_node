import type { Request } from 'express';
import { z } from 'zod';
import { AppError } from './errorHandler.js';

export function parseBody<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, body: unknown): T {
  return schema.parse(body);
}

export function parseQuery<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, query: Request['query']): T {
  return schema.parse(query);
}

const positiveIntIdSchema = z.coerce.number().int().positive('ID tidak valid');

export function parseIdParam(raw: string | string[] | undefined): number {
  const result = positiveIntIdSchema.safeParse(raw);
  if (!result.success) {
    throw new AppError(400, 'INVALID_ID', 'Parameter ID tidak valid.');
  }
  return result.data;
}
