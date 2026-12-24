import { Router } from 'express';
import {
  LOW_STOCK_THRESHOLD,
  getWitaDayRangeUtc,
  getWitaIsoDate,
  getWitaMonthRangeUtc,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    const now = new Date();
    const witaToday = getWitaIsoDate(now);
    const [yearStr, monthStr] = witaToday.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    const todayRange = getWitaDayRangeUtc(witaToday);
    const monthRange = getWitaMonthRangeUtc(year, month);

    // 7 hari terakhir (inklusif hari ini, berbasis tanggal WITA)
    const dayKeys: string[] = [];
    const todayStartMs = todayRange.start.getTime();
    for (let i = 6; i >= 0; i--) {
      const sample = new Date(todayStartMs - i * 24 * 60 * 60 * 1000 + 60_000);
      dayKeys.push(getWitaIsoDate(sample));
    }
    const sevenDaysStart = getWitaDayRangeUtc(dayKeys[0]!).start;
    const sevenDaysEnd = todayRange.end;

    const isAdmin = req.user!.role === 'ADMIN';

    const [
      todayAgg,
      monthSalesAgg,
      monthPurchasesAgg,
      last7Rows,
      lowStockTotalCount,
      lowStockProducts,
      recentRows,
    ] = await Promise.all([
      prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          createdAt: { gte: todayRange.start, lte: todayRange.end },
        },
        _sum: { grandTotal: true },
        _count: { _all: true },
      }),
      prisma.transaction.aggregate({
        where: {
          status: 'COMPLETED',
          createdAt: { gte: monthRange.start, lte: monthRange.end },
        },
        _sum: { grandTotal: true },
      }),
      prisma.purchase.aggregate({
        where: {
          createdAt: { gte: monthRange.start, lte: monthRange.end },
        },
        _sum: { totalAmount: true },
      }),
      prisma.transaction.findMany({
        where: {
          status: 'COMPLETED',
          createdAt: { gte: sevenDaysStart, lte: sevenDaysEnd },
        },
        select: { createdAt: true, grandTotal: true },
      }),
      prisma.product.count({
        where: { deletedAt: null, stock: { lte: LOW_STOCK_THRESHOLD } },
      }),
      prisma.product.findMany({
        where: { deletedAt: null, stock: { lte: LOW_STOCK_THRESHOLD } },
        orderBy: [{ stock: 'asc' }, { name: 'asc' }],
        take: 10,
        select: {
          id: true,
          name: true,
          barcode: true,
          kodeHarga: true,
          stock: true,
        },
      }),
      prisma.transaction.findMany({
        where: isAdmin ? {} : { cashierId: req.user!.id },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          cashier: { select: { name: true } },
          _count: { select: { items: true } },
        },
      }),
    ]);

    const buckets = new Map<string, { totalAmount: number; transactionCount: number }>();
    for (const key of dayKeys) {
      buckets.set(key, { totalAmount: 0, transactionCount: 0 });
    }
    for (const row of last7Rows) {
      const key = getWitaIsoDate(row.createdAt);
      const entry = buckets.get(key);
      if (entry) {
        entry.totalAmount += row.grandTotal;
        entry.transactionCount += 1;
      }
    }

    const salesLast7Days = dayKeys.map((date) => {
      const entry = buckets.get(date)!;
      const [, m, d] = date.split('-');
      return {
        date,
        label: `${d}/${m}`,
        totalAmount: entry.totalAmount,
        transactionCount: entry.transactionCount,
      };
    });

    res.json({
      witaDate: witaToday,
      kpis: {
        salesTodayAmount: todayAgg._sum.grandTotal ?? 0,
        transactionsTodayCount: todayAgg._count._all ?? 0,
        salesMonthAmount: monthSalesAgg._sum.grandTotal ?? 0,
        purchasesMonthAmount: monthPurchasesAgg._sum.totalAmount ?? 0,
      },
      salesLast7Days,
      lowStockProducts,
      lowStockTotalCount,
      recentTransactions: recentRows.map((row) => ({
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
        createdAt: row.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});
