import { Prisma } from '@prisma/client';
import { Router } from 'express';
import {
  calculateTransactionTotals,
  createTransactionSchema,
  getWitaDayRangeUtc,
  transactionsQuerySchema,
  voidTransactionSchema,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam, parseQuery } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';
import { nextDailySequence } from '../../services/sequence.js';

export const transactionsRouter = Router();

transactionsRouter.use(requireAuth);

const ALLOWED_SORT = new Set(['createdAt', 'invoiceNumber', 'grandTotal', 'status']);

async function loadStoreInfo(db: Prisma.TransactionClient | typeof prisma = prisma) {
  const s = await db.storeSetting.findUnique({ where: { id: 1 } });
  return {
    storeName: s?.storeName ?? 'Toko KasirKu',
    storeAddress: s?.storeAddress ?? null,
    storePhone: s?.storePhone ?? null,
    receiptFooter: s?.receiptFooter ?? 'Terima kasih telah berbelanja!',
  };
}

function mapDetail(
  trx: {
    id: number;
    invoiceNumber: string;
    cashierId: number;
    status: 'COMPLETED' | 'VOIDED';
    subtotal: number;
    discountType: 'NONE' | 'NOMINAL' | 'PERCENT';
    discountValue: number;
    discountAmount: number;
    taxEnabled: boolean;
    taxRate: number;
    taxAmount: number;
    grandTotal: number;
    paymentMethod: 'TUNAI' | 'QRIS' | 'TRANSFER' | 'DEBIT';
    paymentRef: string | null;
    paidAmount: number;
    changeAmount: number;
    voidReason: string | null;
    voidedAt: Date | null;
    createdAt: Date;
    cashier: { name: string };
    voidedBy: { name: string } | null;
    items: Array<{
      id: number;
      productId: number;
      productName: string;
      productBarcode: string | null;
      productKodeHarga: string | null;
      unitCost: number;
      unitPrice: number;
      qty: number;
      subtotal: number;
    }>;
  },
  store: {
    storeName: string;
    storeAddress: string | null;
    storePhone: string | null;
    receiptFooter: string | null;
  },
) {
  return {
    id: trx.id,
    invoiceNumber: trx.invoiceNumber,
    cashierId: trx.cashierId,
    cashierName: trx.cashier.name,
    status: trx.status,
    subtotal: trx.subtotal,
    discountType: trx.discountType,
    discountValue: trx.discountValue,
    discountAmount: trx.discountAmount,
    taxEnabled: trx.taxEnabled,
    taxRate: trx.taxRate,
    taxAmount: trx.taxAmount,
    grandTotal: trx.grandTotal,
    paymentMethod: trx.paymentMethod,
    paymentRef: trx.paymentRef,
    paidAmount: trx.paidAmount,
    changeAmount: trx.changeAmount,
    itemCount: trx.items.length,
    voidReason: trx.voidReason,
    voidedByName: trx.voidedBy?.name ?? null,
    voidedAt: trx.voidedAt,
    createdAt: trx.createdAt,
    items: trx.items,
    store,
  };
}

transactionsRouter.get('/', async (req, res, next) => {
  try {
    const query = parseQuery(transactionsQuerySchema, req.query);
    const isAdmin = req.user!.role === 'ADMIN';
    const where: Prisma.TransactionWhereInput = {};

    // RBAC ketat: Kasir hanya boleh melihat riwayat transaksi miliknya sendiri
    if (!isAdmin) {
      where.cashierId = req.user!.id;
    }

    if (query.status !== 'all') {
      where.status = query.status;
    }
    if (query.paymentMethod !== 'all') {
      where.paymentMethod = query.paymentMethod;
    }
    if (query.search) {
      where.OR = [
        { invoiceNumber: { contains: query.search } },
        { paymentRef: { contains: query.search } },
        ...(isAdmin ? [{ cashier: { name: { contains: query.search } } }] : []),
      ];
    }

    if (query.startDate || query.endDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      try {
        if (query.startDate) createdAt.gte = getWitaDayRangeUtc(query.startDate).start;
        if (query.endDate) createdAt.lte = getWitaDayRangeUtc(query.endDate).end;
      } catch (e) {
        throw new AppError(400, 'INVALID_DATE', (e as Error).message);
      }
      where.createdAt = createdAt;
    }

    const sortField = query.sortBy && ALLOWED_SORT.has(query.sortBy) ? query.sortBy : 'createdAt';
    const orderBy = { [sortField]: query.sortDir } as Prisma.TransactionOrderByWithRelationInput;

    const [total, rows] = await Promise.all([
      prisma.transaction.count({ where }),
      prisma.transaction.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          cashier: { select: { name: true } },
          _count: { select: { items: true } },
        },
      }),
    ]);

    res.json({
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
        createdAt: row.createdAt,
      })),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    });
  } catch (err) {
    next(err);
  }
});

transactionsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const trx = await prisma.transaction.findUnique({
      where: { id },
      include: {
        cashier: { select: { name: true } },
        voidedBy: { select: { name: true } },
        items: { orderBy: { id: 'asc' } },
      },
    });
    if (!trx) {
      throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaksi tidak ditemukan.');
    }

    if (req.user!.role !== 'ADMIN' && trx.cashierId !== req.user!.id) {
      throw new AppError(403, 'FORBIDDEN', 'Anda hanya dapat melihat transaksi milik Anda sendiri.');
    }

    const store = await loadStoreInfo();
    res.json({ transaction: mapDetail(trx, store) });
  } catch (err) {
    next(err);
  }
});

transactionsRouter.post('/', async (req, res, next) => {
  try {
    const input = parseBody(createTransactionSchema, req.body);

    // Konsolidasi item duplikat & urutkan productId ASC untuk menghindari InnoDB deadlock
    const qtyMap = new Map<number, number>();
    for (const item of input.items) {
      qtyMap.set(item.productId, (qtyMap.get(item.productId) ?? 0) + item.qty);
    }
    const mergedItems = Array.from(qtyMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([productId, qty]) => ({ productId, qty }));

    const result = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: {
          id: { in: mergedItems.map((i) => i.productId) },
          deletedAt: null,
        },
        select: {
          id: true,
          name: true,
          barcode: true,
          kodeHarga: true,
          hargaBeli: true,
          hargaJual: true,
          stock: true,
        },
      });

      if (products.length !== mergedItems.length) {
        throw new AppError(
          400,
          'PRODUCT_NOT_FOUND',
          'Ada produk di keranjang yang tidak ditemukan atau sudah dihapus.',
        );
      }

      const productMap = new Map(products.map((p) => [p.id, p]));

      // Pengurangan stok atomik kondisional per item
      for (const item of mergedItems) {
        const product = productMap.get(item.productId)!;
        const updated = await tx.product.updateMany({
          where: {
            id: item.productId,
            deletedAt: null,
            stock: { gte: item.qty },
          },
          data: {
            stock: { decrement: item.qty },
          },
        });
        if (updated.count !== 1) {
          throw new AppError(
            409,
            'INSUFFICIENT_STOCK',
            `Stok "${product.name}" tidak mencukupi (tersisa ${product.stock}).`,
          );
        }
      }

      let subtotal = 0;
      const itemSnapshots = mergedItems.map((item) => {
        const p = productMap.get(item.productId)!;
        const lineSubtotal = p.hargaJual * item.qty;
        subtotal += lineSubtotal;
        return {
          productId: p.id,
          productName: p.name,
          productBarcode: p.barcode,
          productKodeHarga: p.kodeHarga,
          unitCost: p.hargaBeli,
          unitPrice: p.hargaJual,
          qty: item.qty,
          subtotal: lineSubtotal,
        };
      });

      const totals = calculateTransactionTotals({
        subtotal,
        discountType: input.discountType,
        discountValue: input.discountValue,
        taxEnabled: input.taxEnabled,
        taxRate: input.taxRate,
      });

      let paidAmount = totals.grandTotal;
      let changeAmount = 0;
      if (input.paymentMethod === 'TUNAI') {
        if (input.paidAmount < totals.grandTotal) {
          throw new AppError(
            400,
            'INSUFFICIENT_PAYMENT',
            'Uang tunai yang diterima kurang dari total pembayaran.',
          );
        }
        paidAmount = input.paidAmount;
        changeAmount = paidAmount - totals.grandTotal;
      }

      const seq = await nextDailySequence(tx, 'TRX');

      const created = await tx.transaction.create({
        data: {
          invoiceNumber: seq.formatted,
          cashierId: req.user!.id,
          status: 'COMPLETED',
          subtotal: totals.subtotal,
          discountType: totals.discountType,
          discountValue: totals.discountValue,
          discountAmount: totals.discountAmount,
          taxEnabled: totals.taxEnabled,
          taxRate: totals.taxRate,
          taxAmount: totals.taxAmount,
          grandTotal: totals.grandTotal,
          paymentMethod: input.paymentMethod,
          paymentRef: input.paymentMethod === 'TUNAI' ? null : (input.paymentRef ?? null),
          paidAmount,
          changeAmount,
          items: {
            create: itemSnapshots,
          },
        },
        include: {
          cashier: { select: { name: true } },
          voidedBy: { select: { name: true } },
          items: { orderBy: { id: 'asc' } },
        },
      });

      const store = await loadStoreInfo(tx);
      return mapDetail(created, store);
    });

    res.status(201).json({ transaction: result });
  } catch (err) {
    next(err);
  }
});

// Void Transaksi (Khusus ADMIN) — kembalikan stok secara atomik & catat Audit Log
transactionsRouter.post('/:id/void', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(voidTransactionSchema, req.body);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.transaction.findUnique({
        where: { id },
        include: { items: { orderBy: { productId: 'asc' } } },
      });
      if (!existing) {
        throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaksi tidak ditemukan.');
      }

      const condUpdate = await tx.transaction.updateMany({
        where: { id, status: 'COMPLETED' },
        data: {
          status: 'VOIDED',
          voidReason: input.reason,
          voidedByUserId: req.user!.id,
          voidedAt: new Date(),
        },
      });
      if (condUpdate.count !== 1) {
        throw new AppError(409, 'ALREADY_VOIDED', 'Transaksi ini sudah di-void sebelumnya.');
      }

      // Kembalikan stok secara atomik per item
      for (const item of existing.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.qty } },
        });
      }

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'TRANSACTION_VOID',
          entityType: 'TRANSACTION',
          entityId: existing.id,
          metadata: {
            invoiceNumber: existing.invoiceNumber,
            grandTotal: existing.grandTotal,
            reason: input.reason,
            restoredItems: existing.items.map((i) => ({
              productId: i.productId,
              productName: i.productName,
              qty: i.qty,
            })),
          },
        },
        tx,
      );

      const updated = await tx.transaction.findUniqueOrThrow({
        where: { id },
        include: {
          cashier: { select: { name: true } },
          voidedBy: { select: { name: true } },
          items: { orderBy: { id: 'asc' } },
        },
      });
      const store = await loadStoreInfo(tx);
      return mapDetail(updated, store);
    });

    res.json({ transaction: result });
  } catch (err) {
    next(err);
  }
});
