import { Prisma } from '@prisma/client';
import { Router } from 'express';
import {
  createSupplierSchema,
  suppliersQuerySchema,
  updateSupplierSchema,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam, parseQuery } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const suppliersRouter = Router();

suppliersRouter.use(requireAuth);

// Dropdown ringan opsional untuk halaman Pembelian Baru (Admin & Kasir)
suppliersRouter.get('/options', async (_req, res, next) => {
  try {
    const items = await prisma.supplier.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

const ALLOWED_SORT = new Set(['name', 'phone', 'createdAt', 'updatedAt']);

suppliersRouter.get('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const query = parseQuery(suppliersQuerySchema, req.query);
    const where: Prisma.SupplierWhereInput = { deletedAt: null };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { phone: { contains: query.search } },
        { address: { contains: query.search } },
      ];
    }

    const sortField = query.sortBy && ALLOWED_SORT.has(query.sortBy) ? query.sortBy : 'name';
    const orderBy = { [sortField]: query.sortDir } as Prisma.SupplierOrderByWithRelationInput;

    const [total, items] = await Promise.all([
      prisma.supplier.count({ where }),
      prisma.supplier.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          name: true,
          phone: true,
          address: true,
          notes: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    res.json({
      items,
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

suppliersRouter.get('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const supplier = await prisma.supplier.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        phone: true,
        address: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!supplier) {
      throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier tidak ditemukan.');
    }
    res.json({ supplier });
  } catch (err) {
    next(err);
  }
});

suppliersRouter.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const input = parseBody(createSupplierSchema, req.body);
    const supplier = await prisma.supplier.create({
      data: {
        name: input.name,
        phone: input.phone ?? null,
        address: input.address ?? null,
        notes: input.notes ?? null,
      },
      select: {
        id: true,
        name: true,
        phone: true,
        address: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    res.status(201).json({ supplier });
  } catch (err) {
    next(err);
  }
});

suppliersRouter.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(updateSupplierSchema, req.body);

    const existing = await prisma.supplier.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier tidak ditemukan.');
    }

    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        address: true,
        notes: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    res.json({ supplier });
  } catch (err) {
    next(err);
  }
});

suppliersRouter.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const existing = await prisma.supplier.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new AppError(404, 'SUPPLIER_NOT_FOUND', 'Supplier tidak ditemukan.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.supplier.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'SUPPLIER_SOFT_DELETE',
          entityType: 'SUPPLIER',
          entityId: id,
          metadata: { name: existing.name },
        },
        tx,
      );
    });

    res.json({ message: `Supplier "${existing.name}" berhasil dihapus.` });
  } catch (err) {
    next(err);
  }
});
