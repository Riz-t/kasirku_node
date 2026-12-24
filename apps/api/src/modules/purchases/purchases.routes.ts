import { Prisma } from '@prisma/client';
import { Router } from 'express';
import {
  createPurchaseSchema,
  getWitaDayRangeUtc,
  purchasesQuerySchema,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam, parseQuery } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';
import { nextDailySequence } from '../../services/sequence.js';

export const purchasesRouter = Router();

purchasesRouter.use(requireAuth);

const ALLOWED_SORT = new Set(['createdAt', 'purchaseNumber', 'totalAmount']);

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
  p: {
    id: number;
    purchaseNumber: string;
    supplierId: number | null;
    createdByUserId: number;
    notes: string | null;
    totalAmount: number;
    createdAt: Date;
    supplier: { name: string } | null;
    createdBy: { name: string };
    items: Array<{
      id: number;
      productId: number;
      productName: string;
      productBarcode: string | null;
      productKodeHarga: string | null;
      unitCost: number;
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
    id: p.id,
    purchaseNumber: p.purchaseNumber,
    supplierId: p.supplierId,
    supplierName: p.supplier?.name ?? null,
    createdById: p.createdByUserId,
    createdByName: p.createdBy.name,
    notes: p.notes,
    totalAmount: p.totalAmount,
    itemCount: p.items.length,
    createdAt: p.createdAt,
    items: p.items,
    store,
  };
}

purchasesRouter.get('/', async (req, res, next) => {
  try {
    const query = parseQuery(purchasesQuerySchema, req.query);
    const where: Prisma.PurchaseWhereInput = {};

    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }
    if (query.search) {
      where.OR = [
        { purchaseNumber: { contains: query.search } },
        { notes: { contains: query.search } },
        { supplier: { name: { contains: query.search } } },
        { createdBy: { name: { contains: query.search } } },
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
    const orderBy = { [sortField]: query.sortDir } as Prisma.PurchaseOrderByWithRelationInput;

    const [total, rows] = await Promise.all([
      prisma.purchase.count({ where }),
      prisma.purchase.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          supplier: { select: { name: true } },
          createdBy: { select: { name: true } },
          _count: { select: { items: true } },
        },
      }),
    ]);

    res.json({
      items: rows.map((row) => ({
        id: row.id,
        purchaseNumber: row.purchaseNumber,
        supplierId: row.supplierId,
        supplierName: row.supplier?.name ?? null,
        createdById: row.createdByUserId,
        createdByName: row.createdBy.name,
        notes: row.notes,
        totalAmount: row.totalAmount,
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

purchasesRouter.get('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const purchase = await prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: { select: { name: true } },
        createdBy: { select: { name: true } },
        items: { orderBy: { id: 'asc' } },
      },
    });
    if (!purchase) {
      throw new AppError(404, 'PURCHASE_NOT_FOUND', 'Nota pembelian tidak ditemukan.');
    }

    const store = await loadStoreInfo();
    res.json({ purchase: mapDetail(purchase, store) });
  } catch (err) {
    next(err);
  }
});

purchasesRouter.post('/', async (req, res, next) => {
  try {
    const input = parseBody(createPurchaseSchema, req.body);

    // Konsolidasi produk duplikat (jumlahkan qty, pakai unitCost baris terakhir) & urutkan ASC
    const itemMap = new Map<number, { qty: number; unitCost: number }>();
    for (const item of input.items) {
      const prev = itemMap.get(item.productId);
      itemMap.set(item.productId, {
        qty: (prev?.qty ?? 0) + item.qty,
        unitCost: item.unitCost,
      });
    }
    const mergedItems = Array.from(itemMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([productId, data]) => ({ productId, ...data }));

    const result = await prisma.$transaction(async (tx) => {
      if (input.supplierId) {
        const supplier = await tx.supplier.findFirst({
          where: { id: input.supplierId, deletedAt: null },
          select: { id: true },
        });
        if (!supplier) {
          throw new AppError(400, 'SUPPLIER_NOT_FOUND', 'Supplier tidak ditemukan atau sudah dihapus.');
        }
      }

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
        },
      });
      if (products.length !== mergedItems.length) {
        throw new AppError(
          400,
          'PRODUCT_NOT_FOUND',
          'Ada produk yang tidak ditemukan atau sudah dihapus.',
        );
      }

      const productMap = new Map(products.map((p) => [p.id, p]));

      let totalAmount = 0;
      const itemSnapshots = mergedItems.map((item) => {
        const p = productMap.get(item.productId)!;
        const subtotal = item.unitCost * item.qty;
        totalAmount += subtotal;
        return {
          productId: p.id,
          productName: p.name,
          productBarcode: p.barcode,
          productKodeHarga: p.kodeHarga,
          unitCost: item.unitCost,
          qty: item.qty,
          subtotal,
        };
      });

      const seq = await nextDailySequence(tx, 'PB');

      const created = await tx.purchase.create({
        data: {
          purchaseNumber: seq.formatted,
          supplierId: input.supplierId ?? null,
          createdByUserId: req.user!.id,
          notes: input.notes ?? null,
          totalAmount,
          items: {
            create: itemSnapshots,
          },
        },
        include: {
          supplier: { select: { name: true } },
          createdBy: { select: { name: true } },
          items: { orderBy: { id: 'asc' } },
        },
      });

      // Penambahan stok atomik & auto-update product.hargaBeli
      for (const item of mergedItems) {
        const existing = productMap.get(item.productId)!;
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stock: { increment: item.qty },
            hargaBeli: item.unitCost,
          },
        });

        if (item.unitCost !== existing.hargaBeli) {
          await recordAuditLog(
            {
              req,
              actorUserId: req.user!.id,
              actorUsername: req.user!.username,
              action: 'PRODUCT_PRICE_CHANGE',
              entityType: 'PRODUCT',
              entityId: existing.id,
              metadata: {
                source: 'PURCHASE',
                purchaseId: created.id,
                purchaseNumber: created.purchaseNumber,
                productName: existing.name,
                before: { hargaBeli: existing.hargaBeli },
                after: { hargaBeli: item.unitCost },
              },
            },
            tx,
          );
        }
      }

      const store = await loadStoreInfo(tx);
      return mapDetail(created, store);
    });

    res.status(201).json({ purchase: result });
  } catch (err) {
    next(err);
  }
});
