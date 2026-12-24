import {
  getWitaDayRangeUtc,
  getWitaIsoDate,
  type PaymentMethod,
  type PurchasesReportDto,
  type SalesReportDto,
} from '@kasirku/shared';
import { prisma } from '../config/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export function resolveReportDateRange(
  rawStart?: string,
  rawEnd?: string,
): { startDate: string; endDate: string; startUtc: Date; endUtc: Date } {
  const today = getWitaIsoDate(new Date());
  const startDate = rawStart ?? `${today.slice(0, 7)}-01`;
  const endDate = rawEnd ?? today;

  if (startDate > endDate) {
    throw new AppError(400, 'INVALID_DATE_RANGE', 'Tanggal mulai tidak boleh melebihi tanggal akhir.');
  }

  try {
    return {
      startDate,
      endDate,
      startUtc: getWitaDayRangeUtc(startDate).start,
      endUtc: getWitaDayRangeUtc(endDate).end,
    };
  } catch (err) {
    throw new AppError(400, 'INVALID_DATE', (err as Error).message);
  }
}

export async function getStoreName(): Promise<string> {
  const s = await prisma.storeSetting.findUnique({ where: { id: 1 }, select: { storeName: true } });
  return s?.storeName ?? 'Toko KasirKu';
}

export async function getSalesReportData(
  startDate: string,
  endDate: string,
  startUtc: Date,
  endUtc: Date,
): Promise<SalesReportDto> {
  const rows = await prisma.transaction.findMany({
    where: {
      createdAt: { gte: startUtc, lte: endUtc },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      cashier: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  const byPaymentMethod: Record<PaymentMethod, number> = {
    TUNAI: 0,
    QRIS: 0,
    TRANSFER: 0,
    DEBIT: 0,
  };

  let activeCount = 0;
  let subtotalTotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let grandTotal = 0;
  let voidedCount = 0;
  let voidedAmount = 0;

  for (const row of rows) {
    if (row.status === 'VOIDED') {
      voidedCount += 1;
      voidedAmount += row.grandTotal;
      continue;
    }
    activeCount += 1;
    subtotalTotal += row.subtotal;
    discountTotal += row.discountAmount;
    taxTotal += row.taxAmount;
    grandTotal += row.grandTotal;
    byPaymentMethod[row.paymentMethod] += row.grandTotal;
  }

  return {
    startDate,
    endDate,
    summary: {
      activeCount,
      subtotalTotal,
      discountTotal,
      taxTotal,
      grandTotal,
      voidedCount,
      voidedAmount,
      byPaymentMethod,
    },
    items: rows.map((row) => ({
      id: row.id,
      invoiceNumber: row.invoiceNumber,
      cashierId: row.cashierId,
      cashierName: row.cashier.name,
      status: row.status,
      subtotal: row.subtotal,
      discountType: row.discountType,
      discountValue: row.discountValue,
      discountAmount: row.discountAmount,
      taxEnabled: row.taxEnabled,
      taxRate: row.taxRate,
      taxAmount: row.taxAmount,
      grandTotal: row.grandTotal,
      paymentMethod: row.paymentMethod,
      paymentRef: row.paymentRef,
      paidAmount: row.paidAmount,
      changeAmount: row.changeAmount,
      itemCount: row._count.items,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}

export async function getPurchasesReportData(
  startDate: string,
  endDate: string,
  startUtc: Date,
  endUtc: Date,
): Promise<PurchasesReportDto> {
  const rows = await prisma.purchase.findMany({
    where: {
      createdAt: { gte: startUtc, lte: endUtc },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      supplier: { select: { name: true } },
      createdBy: { select: { name: true } },
      items: { select: { qty: true } },
    },
  });

  let totalQty = 0;
  let totalAmount = 0;

  const items = rows.map((row) => {
    const qtySum = row.items.reduce((s, i) => s + i.qty, 0);
    totalQty += qtySum;
    totalAmount += row.totalAmount;
    return {
      id: row.id,
      purchaseNumber: row.purchaseNumber,
      supplierId: row.supplierId,
      supplierName: row.supplier?.name ?? null,
      createdById: row.createdByUserId,
      createdByName: row.createdBy.name,
      notes: row.notes,
      totalAmount: row.totalAmount,
      itemCount: row.items.length,
      totalQty: qtySum,
      createdAt: row.createdAt.toISOString(),
    };
  });

  return {
    startDate,
    endDate,
    summary: {
      purchaseCount: rows.length,
      totalQty,
      totalAmount,
    },
    items,
  };
}
