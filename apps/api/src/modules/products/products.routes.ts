import { Prisma } from '@prisma/client';
import { Router } from 'express';
import {
  LOW_STOCK_THRESHOLD,
  createProductSchema,
  productLookupQuerySchema,
  productsQuerySchema,
  updateProductSchema,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam, parseQuery } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const productsRouter = Router();

productsRouter.use(requireAuth);

const ALLOWED_SORT = new Set(['name', 'hargaBeli', 'hargaJual', 'stock', 'createdAt', 'updatedAt']);

const PRODUCT_SELECT = {
  id: true,
  categoryId: true,
  name: true,
  kodeHarga: true,
  barcode: true,
  hargaBeli: true,
  hargaJual: true,
  stock: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: { name: true },
  },
} as const;

function mapProduct(row: {
  id: number;
  categoryId: number | null;
  name: string;
  kodeHarga: string | null;
  barcode: string | null;
  hargaBeli: number;
  hargaJual: number;
  stock: number;
  createdAt: Date;
  updatedAt: Date;
  category: { name: string } | null;
}) {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categoryName: row.category?.name ?? null,
    name: row.name,
    kodeHarga: row.kodeHarga,
    barcode: row.barcode,
    hargaBeli: row.hargaBeli,
    hargaJual: row.hargaJual,
    stock: row.stock,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// Resolusi Dual-Code: prioritas barcode unik -> fallback kode_harga (boleh duplikat)
productsRouter.get('/lookup', async (req, res, next) => {
  try {
    const query = parseQuery(productLookupQuerySchema, req.query);
    const stockFilter = query.includeZeroStock ? {} : { stock: { gt: 0 } };

    const byBarcode = await prisma.product.findFirst({
      where: {
        deletedAt: null,
        barcode: query.code,
        ...stockFilter,
      },
      select: PRODUCT_SELECT,
    });

    if (byBarcode) {
      res.json({
        matchType: 'BARCODE',
        items: [mapProduct(byBarcode)],
      });
      return;
    }

    const byKodeHarga = await prisma.product.findMany({
      where: {
        deletedAt: null,
        kodeHarga: query.code,
        ...stockFilter,
      },
      orderBy: { name: 'asc' },
      select: PRODUCT_SELECT,
    });

    if (byKodeHarga.length === 1) {
      res.json({
        matchType: 'KODE_HARGA_SINGLE',
        items: byKodeHarga.map(mapProduct),
      });
      return;
    }

    if (byKodeHarga.length > 1) {
      res.json({
        matchType: 'KODE_HARGA_MULTIPLE',
        items: byKodeHarga.map(mapProduct),
      });
      return;
    }

    res.json({
      matchType: 'NONE',
      items: [],
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.get('/', async (req, res, next) => {
  try {
    const query = parseQuery(productsQuerySchema, req.query);
    const where: Prisma.ProductWhereInput = { deletedAt: null };

    if (query.categoryId) {
      where.categoryId = query.categoryId;
    }
    if (query.stockStatus === 'low') {
      where.stock = { lte: LOW_STOCK_THRESHOLD };
    } else if (query.stockStatus === 'out') {
      where.stock = { equals: 0 };
    } else if (query.stockStatus === 'available') {
      where.stock = { gt: LOW_STOCK_THRESHOLD };
    }

    if (query.hasBarcode === 'yes') {
      where.barcode = { not: null };
    } else if (query.hasBarcode === 'no') {
      where.barcode = null;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { barcode: { contains: query.search } },
        { kodeHarga: { contains: query.search } },
      ];
    }

    const sortField = query.sortBy && ALLOWED_SORT.has(query.sortBy) ? query.sortBy : 'updatedAt';
    const orderBy = { [sortField]: query.sortDir } as Prisma.ProductOrderByWithRelationInput;

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: PRODUCT_SELECT,
      }),
    ]);

    res.json({
      items: rows.map(mapProduct),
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

productsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const row = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: PRODUCT_SELECT,
    });
    if (!row) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan.');
    }
    res.json({ product: mapProduct(row) });
  } catch (err) {
    next(err);
  }
});

productsRouter.post('/', async (req, res, next) => {
  try {
    const input = parseBody(createProductSchema, req.body);

    if (input.categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!cat) {
        throw new AppError(400, 'CATEGORY_NOT_FOUND', 'Kategori yang dipilih tidak ditemukan.');
      }
    }

    const created = await prisma.product.create({
      data: {
        name: input.name,
        categoryId: input.categoryId ?? null,
        kodeHarga: input.kodeHarga ?? null,
        barcode: input.barcode ?? null,
        hargaBeli: input.hargaBeli,
        hargaJual: input.hargaJual,
        stock: input.stock,
      },
      select: PRODUCT_SELECT,
    });

    res.status(201).json({ product: mapProduct(created) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      next(new AppError(409, 'BARCODE_EXISTS', 'Barcode tersebut sudah digunakan oleh produk aktif lain.'));
      return;
    }
    next(err);
  }
});

productsRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(updateProductSchema, req.body);

    const existing = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, hargaBeli: true, hargaJual: true },
    });
    if (!existing) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan.');
    }

    if (input.categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!cat) {
        throw new AppError(400, 'CATEGORY_NOT_FOUND', 'Kategori yang dipilih tidak ditemukan.');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.product.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
          ...(input.kodeHarga !== undefined ? { kodeHarga: input.kodeHarga } : {}),
          ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
          ...(input.hargaBeli !== undefined ? { hargaBeli: input.hargaBeli } : {}),
          ...(input.hargaJual !== undefined ? { hargaJual: input.hargaJual } : {}),
          ...(input.stock !== undefined ? { stock: input.stock } : {}),
        },
        select: PRODUCT_SELECT,
      });

      const priceChanged =
        row.hargaBeli !== existing.hargaBeli || row.hargaJual !== existing.hargaJual;

      if (priceChanged) {
        await recordAuditLog(
          {
            req,
            actorUserId: req.user!.id,
            actorUsername: req.user!.username,
            action: 'PRODUCT_PRICE_CHANGE',
            entityType: 'PRODUCT',
            entityId: row.id,
            metadata: {
              source: 'PRODUCT_EDIT',
              productName: row.name,
              before: { hargaBeli: existing.hargaBeli, hargaJual: existing.hargaJual },
              after: { hargaBeli: row.hargaBeli, hargaJual: row.hargaJual },
            },
          },
          tx,
        );
      }

      return row;
    });

    res.json({ product: mapProduct(updated) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      next(new AppError(409, 'BARCODE_EXISTS', 'Barcode tersebut sudah digunakan oleh produk aktif lain.'));
      return;
    }
    next(err);
  }
});

// Kedua role (ADMIN & KASIR) diizinkan melakukan soft-delete produk; wajib tercatat di Audit Log
productsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const existing = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, barcode: true, kodeHarga: true, stock: true },
    });
    if (!existing) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'PRODUCT_SOFT_DELETE',
          entityType: 'PRODUCT',
          entityId: existing.id,
          metadata: {
            productName: existing.name,
            barcode: existing.barcode,
            kodeHarga: existing.kodeHarga,
            stock: existing.stock,
          },
        },
        tx,
      );
    });

    res.json({ message: `Produk "${existing.name}" berhasil dihapus.` });
  } catch (err) {
    next(err);
  }
});
