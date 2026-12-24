import { WITA_OFFSET_HOURS, type SequenceType } from '../constants/index.js';

const WITA_OFFSET_MS = WITA_OFFSET_HOURS * 60 * 60 * 1000;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toWitaShiftedDate(date: Date): Date {
  return new Date(date.getTime() + WITA_OFFSET_MS);
}

export function getWitaDateKey(date: Date = new Date()): string {
  const shifted = toWitaShiftedDate(date);
  return `${shifted.getUTCFullYear()}${pad2(shifted.getUTCMonth() + 1)}${pad2(shifted.getUTCDate())}`;
}

export function getWitaIsoDate(date: Date = new Date()): string {
  const shifted = toWitaShiftedDate(date);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

export function getWitaDayRangeUtc(isoDate: string): { start: Date; end: Date } {
  if (!ISO_DATE_RE.test(isoDate)) {
    throw new Error(`Format tanggal tidak valid (harus YYYY-MM-DD): ${isoDate}`);
  }
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() + 1 !== month ||
    check.getUTCDate() !== day
  ) {
    throw new Error(`Tanggal kalender tidak valid: ${isoDate}`);
  }

  const startUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0, 0) - WITA_OFFSET_MS;
  const endUtcMs = Date.UTC(year, month - 1, day, 23, 59, 59, 999) - WITA_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}

export function getWitaMonthRangeUtc(year: number, month: number): { start: Date; end: Date } {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Bulan/tahun tidak valid: ${year}-${month}`);
  }
  const startUtcMs = Date.UTC(year, month - 1, 1, 0, 0, 0, 0) - WITA_OFFSET_MS;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endUtcMs = Date.UTC(year, month - 1, lastDay, 23, 59, 59, 999) - WITA_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}

export function formatWitaDateTime(date: Date | string): string {
  const parsed = typeof date === 'string' ? new Date(date) : date;
  const shifted = toWitaShiftedDate(parsed);
  return `${pad2(shifted.getUTCDate())}/${pad2(shifted.getUTCMonth() + 1)}/${shifted.getUTCFullYear()} ${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())} WITA`;
}

export function formatInvoiceNumber(type: SequenceType, dateKey: string, seq: number): string {
  return `${type}-${dateKey}-${String(seq).padStart(4, '0')}`;
}
