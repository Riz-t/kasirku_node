import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then allow local apps/api/.env override
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env'), override: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  COOKIE_NAME: z.string().min(1).default('kasirku_session'),
  JWT_SECRET: z.string().min(16).optional(),
  DATABASE_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Konfigurasi environment tidak valid:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production' && !raw.JWT_SECRET) {
  console.error('JWT_SECRET wajib diisi pada environment production.');
  process.exit(1);
}

if (raw.NODE_ENV !== 'production' && !raw.JWT_SECRET) {
  console.warn('[KasirKu API] JWT_SECRET tidak disetel — memakai dev secret sementara.');
}

export const env = {
  ...raw,
  JWT_SECRET: raw.JWT_SECRET ?? 'kasirku-dev-only-secret-change-in-production',
} as const;
