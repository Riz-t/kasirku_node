import type { Prisma } from '@prisma/client';
import { formatInvoiceNumber, getWitaDateKey, type SequenceType } from '@kasirku/shared';

/**
 * Menghasilkan nomor urut harian atomik berbasis tanggal WITA (Asia/Makassar)
 * di dalam Prisma transaction aktif untuk mencegah duplikasi saat konkuren.
 * Memakai backtick pada `last_value` karena merupakan reserved keyword di MySQL 8.0.
 */
export async function nextDailySequence(
  tx: Prisma.TransactionClient,
  type: SequenceType,
  now: Date = new Date(),
): Promise<{ dateKey: string; seq: number; formatted: string }> {
  const dateKey = getWitaDateKey(now);

  await tx.$executeRawUnsafe(
    'INSERT INTO `daily_sequences` (`type`, `date_key`, `last_value`) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE `last_value` = `last_value` + 1',
    type,
    dateKey,
  );

  const rows = await tx.$queryRawUnsafe<Array<{ last_value: number | bigint }>>(
    'SELECT `last_value` FROM `daily_sequences` WHERE `type` = ? AND `date_key` = ? FOR UPDATE',
    type,
    dateKey,
  );

  const seq = Number(rows[0]?.last_value ?? 1);
  return {
    dateKey,
    seq,
    formatted: formatInvoiceNumber(type, dateKey, seq),
  };
}
