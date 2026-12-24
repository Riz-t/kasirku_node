import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');

function loadRootEnv() {
  const envPath = path.resolve(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadRootEnv();

const baseDbUrl = process.env.DATABASE_URL ?? 'mysql://root:@127.0.0.1:3306/kasirku_node';
const parsedUrl = new URL(baseDbUrl);
parsedUrl.pathname = '/kasirku_node_test';
const testDbUrl = process.env.TEST_DATABASE_URL ?? parsedUrl.toString();

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...opts,
  });
  if (res.status !== 0) {
    throw new Error(`Command failed (${res.status}): ${cmd} ${args.join(' ')}`);
  }
}

console.log('[E2E DB] Menyiapkan database terisolasi: kasirku_node_test');

// 1. Create database using Prisma db execute via main URL
const createDbSql =
  'CREATE DATABASE IF NOT EXISTS `kasirku_node_test` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;';
const createRes = spawnSync(
  'pnpm',
  ['--filter', '@kasirku/api', 'exec', 'prisma', 'db', 'execute', '--stdin', '--schema=prisma/schema.prisma'],
  {
    cwd: rootDir,
    input: createDbSql,
    stdio: ['pipe', 'inherit', 'inherit'],
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: baseDbUrl },
  },
);
if (createRes.status !== 0) {
  throw new Error('Gagal membuat database kasirku_node_test');
}

// 2. Deploy migrations to kasirku_node_test
run(
  'pnpm',
  ['--filter', '@kasirku/api', 'exec', 'prisma', 'migrate', 'deploy'],
  {
    cwd: rootDir,
    env: { ...process.env, DATABASE_URL: testDbUrl },
  },
);

// 3. Truncate all tables cleanly before seeding
const truncateSql = [
  'SET FOREIGN_KEY_CHECKS = 0;',
  'TRUNCATE TABLE `audit_logs`;',
  'TRUNCATE TABLE `held_cart_items`;',
  'TRUNCATE TABLE `held_carts`;',
  'TRUNCATE TABLE `transaction_items`;',
  'TRUNCATE TABLE `transactions`;',
  'TRUNCATE TABLE `purchase_items`;',
  'TRUNCATE TABLE `purchases`;',
  'TRUNCATE TABLE `daily_sequences`;',
  'TRUNCATE TABLE `products`;',
  'TRUNCATE TABLE `suppliers`;',
  'TRUNCATE TABLE `categories`;',
  'TRUNCATE TABLE `store_settings`;',
  'TRUNCATE TABLE `users`;',
  'SET FOREIGN_KEY_CHECKS = 1;',
].join('\n');

const truncRes = spawnSync(
  'pnpm',
  ['--filter', '@kasirku/api', 'exec', 'prisma', 'db', 'execute', '--stdin', '--schema=prisma/schema.prisma'],
  {
    cwd: rootDir,
    input: truncateSql,
    stdio: ['pipe', 'inherit', 'inherit'],
    shell: process.platform === 'win32',
    env: { ...process.env, DATABASE_URL: testDbUrl },
  },
);
if (truncRes.status !== 0) {
  throw new Error('Gagal mengosongkan tabel kasirku_node_test');
}

// 4. Seed kasirku_node_test
run('pnpm', ['--filter', '@kasirku/api', 'exec', 'tsx', 'prisma/seed.ts'], {
  cwd: rootDir,
  env: { ...process.env, DATABASE_URL: testDbUrl },
});

console.log('[E2E DB] kasirku_node_test siap!');
