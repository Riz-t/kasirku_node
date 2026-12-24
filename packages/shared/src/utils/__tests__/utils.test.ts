import { describe, expect, it } from 'vitest';
import { formatNumberId, formatRupiah, parseRupiahInput } from '../currency.js';
import {
  formatInvoiceNumber,
  formatWitaDateTime,
  getWitaDateKey,
  getWitaDayRangeUtc,
  getWitaIsoDate,
  getWitaMonthRangeUtc,
} from '../witaDate.js';
import { calculateTransactionTotals } from '../pricing.js';
import {
  centerText,
  formatPurchaseNoteLines,
  formatReceiptLines,
  padColumns,
  wrapText,
} from '../escposLayout.js';

describe('currency utils', () => {
  it('formats whole Rupiah without decimals', () => {
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(15000)).toBe('Rp15.000');
    expect(formatRupiah(1234567)).toBe('Rp1.234.567');
    expect(formatRupiah(-1500)).toBe('-Rp1.500');
    expect(formatNumberId(10989)).toBe('10.989');
  });

  it('parses Rupiah input strings safely', () => {
    expect(parseRupiahInput('Rp15.000')).toBe(15000);
    expect(parseRupiahInput('abc')).toBe(0);
    expect(parseRupiahInput('')).toBe(0);
  });
});

describe('WITA date utils (Asia/Makassar, UTC+8)', () => {
  it('maps UTC 16:30 to next day 00:30 WITA', () => {
    const utcDate = new Date('2026-12-23T16:30:00.000Z');
    expect(getWitaDateKey(utcDate)).toBe('20261224');
    expect(getWitaIsoDate(utcDate)).toBe('2026-12-24');
    expect(formatWitaDateTime(utcDate)).toBe('24/12/2026 00:30 WITA');
  });

  it('builds exact UTC bounds for a WITA day and month', () => {
    const day = getWitaDayRangeUtc('2026-12-24');
    expect(day.start.toISOString()).toBe('2026-12-23T16:00:00.000Z');
    expect(day.end.toISOString()).toBe('2026-12-24T15:59:59.999Z');

    const feb = getWitaMonthRangeUtc(2026, 2);
    expect(feb.start.toISOString()).toBe('2026-01-31T16:00:00.000Z');
    expect(feb.end.toISOString()).toBe('2026-02-28T15:59:59.999Z');
  });

  it('rejects invalid calendar dates', () => {
    expect(() => getWitaDayRangeUtc('2026-02-30')).toThrow();
    expect(() => getWitaDayRangeUtc('24-12-2026')).toThrow();
  });

  it('formats invoice numbers with 4-digit padding', () => {
    expect(formatInvoiceNumber('TRX', '20261224', 1)).toBe('TRX-20261224-0001');
    expect(formatInvoiceNumber('PB', '20261224', 42)).toBe('PB-20261224-0042');
  });
});

describe('pricing calculator', () => {
  it('computes percent discount then PPN with rounding matching receipt example', () => {
    const res = calculateTransactionTotals({
      subtotal: 11000,
      discountType: 'PERCENT',
      discountValue: 10,
      taxEnabled: true,
      taxRate: 11,
    });
    expect(res.discountAmount).toBe(1100);
    expect(res.taxableBase).toBe(9900);
    expect(res.taxAmount).toBe(1089);
    expect(res.grandTotal).toBe(10989);
  });

  it('clamps nominal discount and disables tax when taxEnabled is false', () => {
    const res = calculateTransactionTotals({
      subtotal: 5000,
      discountType: 'NOMINAL',
      discountValue: 99999,
      taxEnabled: false,
      taxRate: 11,
    });
    expect(res.discountAmount).toBe(5000);
    expect(res.taxableBase).toBe(0);
    expect(res.taxRate).toBe(0);
    expect(res.taxAmount).toBe(0);
    expect(res.grandTotal).toBe(0);
  });
});

describe('escpos 58mm layout helpers', () => {
  it('keeps lines within 32 characters', () => {
    expect(padColumns('TOTAL', '10.989').length).toBe(32);
    expect(centerText('KASIRKU').length).toBeLessThanOrEqual(32);
    const wrapped = wrapText('Supercalifragilisticexpialidocious123456', 32);
    expect(wrapped.every((l) => l.length <= 32)).toBe(true);
    expect(wrapped.length).toBe(2);
  });

  it('renders sales receipt and purchase note within 32 columns', () => {
    const receipt = formatReceiptLines({
      store: {
        storeName: 'KasirKu Demo',
        storeAddress: 'Jl. Contoh No. 12, Makassar',
        storePhone: '0812-3456-7890',
        receiptFooter: 'Terima kasih telah belanja',
      },
      invoiceNumber: 'TRX-20261224-0001',
      createdAt: new Date('2026-12-24T06:20:00.000Z'),
      cashierName: 'Budi',
      status: 'COMPLETED',
      items: [
        { productName: 'Indomie Goreng Original', qty: 2, unitPrice: 3500, subtotal: 7000 },
        { productName: 'Aqua Botol 600ml', qty: 1, unitPrice: 4000, subtotal: 4000 },
      ],
      subtotal: 11000,
      discountType: 'PERCENT',
      discountValue: 10,
      discountAmount: 1100,
      taxEnabled: true,
      taxRate: 11,
      taxAmount: 1089,
      grandTotal: 10989,
      paymentMethod: 'TUNAI',
      paidAmount: 20000,
      changeAmount: 9011,
    });
    expect(receipt.some((l) => l.includes('TRX-20261224-0001'))).toBe(true);
    expect(receipt.some((l) => l.includes('KEMBALI'))).toBe(true);
    expect(receipt.every((l) => l.length <= 32)).toBe(true);

    const purchase = formatPurchaseNoteLines({
      store: { storeName: 'KasirKu Demo' },
      purchaseNumber: 'PB-20261224-0001',
      createdAt: new Date('2026-12-24T07:05:00.000Z'),
      createdByName: 'Sari',
      supplierName: 'PT Maju Jaya',
      notes: 'Stok mingguan',
      items: [{ productName: 'Indomie Goreng Original', qty: 40, unitCost: 2800, subtotal: 112000 }],
      totalAmount: 112000,
    });
    expect(purchase.some((l) => l.includes('PB-20261224-0001'))).toBe(true);
    expect(purchase.every((l) => l.length <= 32)).toBe(true);
  });
});
