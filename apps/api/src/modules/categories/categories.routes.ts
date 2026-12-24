import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { createCategorySchema, updateCategorySchema } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const categoriesRouter = Router();

categoriesRouter.use(requireAuth);

categoriesRouter.get('/', async (_req, res, next) => {
  try {
    const rows = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            products: {
              where: { deletedAt: null },
            },
          },
        },
      },
    });

    res.json({
      items: rows.map((row) => ({
        id: row.id,
        name: row.name,
        productCount: row._count.products,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

categoriesRouter.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const input = parseBody(createCategorySchema, req.body);
    const created = await prisma.category.create({
      data: { name: input.name },
    });

    res.status(201).json({
      category: {
        id: created.id,
        name: created.name,
        productCount: 0,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      next(new AppError(409, 'CATEGORY_EXISTS', 'Nama kategori sudah digunakan.'));
      return;
    }
    next(err);
  }
});

categoriesRouter.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(updateCategorySchema, req.body);

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan.');
    }

    const updated = await prisma.category.update({
      where: { id },
      data: { name: input.name },
      include: {
        _count: {
          select: {
            products: { where: { deletedAt: null } },
          },
        },
      },
    });

    res.json({
      category: {
        id: updated.id,
        name: updated.name,
        productCount: updated._count.products,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      next(new AppError(409, 'CATEGORY_EXISTS', 'Nama kategori sudah digunakan.'));
      return;
    }
    next(err);
  }
});

categoriesRouter.delete('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const existing = await prisma.category.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            products: { where: { deletedAt: null } },
          },
        },
      },
    });

    if (!existing) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan.');
    }

    if (existing._count.products > 0) {
      throw new AppError(
        409,
        'CATEGORY_IN_USE',
        `Kategori "${existing.name}" tidak dapat dihapus karena masih digunakan oleh ${existing._count.products} produk aktif.`,
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'CATEGORY_DELETE',
          entityType: 'CATEGORY',
          entityId: id,
          metadata: { name: existing.name },
        },
        tx,
      );
    });

    res.json({ message: `Kategori "${existing.name}" berhasil dihapus.` });
  } catch (err) {
    next(err);
  }
});
