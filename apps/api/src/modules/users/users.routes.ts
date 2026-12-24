import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { Router } from 'express';
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  usersQuerySchema,
} from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam, parseQuery } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const usersRouter = Router();

usersRouter.use(requireAuth, requireRole('ADMIN'));

const ALLOWED_SORT = new Set(['username', 'name', 'role', 'isActive', 'createdAt']);

usersRouter.get('/', async (req, res, next) => {
  try {
    const query = parseQuery(usersQuerySchema, req.query);
    const where: Prisma.UserWhereInput = { deletedAt: null };

    if (query.role) {
      where.role = query.role;
    }
    if (query.isActive === 'true') {
      where.isActive = true;
    } else if (query.isActive === 'false') {
      where.isActive = false;
    }
    if (query.search) {
      where.OR = [
        { username: { contains: query.search } },
        { name: { contains: query.search } },
      ];
    }

    const sortField = query.sortBy && ALLOWED_SORT.has(query.sortBy) ? query.sortBy : 'createdAt';
    const orderBy = { [sortField]: query.sortDir } as Prisma.UserOrderByWithRelationInput;

    const [total, rows] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          username: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
    ]);

    res.json({
      items: rows,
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

usersRouter.post('/', async (req, res, next) => {
  try {
    const input = parseBody(createUserSchema, req.body);
    const existing = await prisma.user.findUnique({ where: { username: input.username } });
    if (existing) {
      throw new AppError(409, 'USERNAME_EXISTS', `Username "${input.username}" sudah digunakan.`);
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username: input.username,
          name: input.name,
          passwordHash,
          role: input.role,
          isActive: input.isActive,
        },
        select: {
          id: true,
          username: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'USER_CREATE',
          entityType: 'USER',
          entityId: user.id,
          metadata: {
            username: user.username,
            name: user.name,
            role: user.role,
            isActive: user.isActive,
          },
        },
        tx,
      );

      return user;
    });

    res.status(201).json({ user: created });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(updateUserSchema, req.body);

    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, username: true, name: true, role: true, isActive: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    if (id === req.user!.id) {
      if (input.role && input.role !== 'ADMIN') {
        throw new AppError(400, 'SELF_DEMOTION', 'Anda tidak dapat menurunkan role akun sendiri.');
      }
      if (input.isActive === false) {
        throw new AppError(400, 'SELF_DEACTIVATE', 'Anda tidak dapat menonaktifkan akun sendiri.');
      }
    }

    const roleOrStatusChanged =
      (input.role !== undefined && input.role !== existing.role) ||
      (input.isActive !== undefined && input.isActive !== existing.isActive);

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(roleOrStatusChanged ? { tokenVersion: { increment: 1 } } : {}),
        },
        select: {
          id: true,
          username: true,
          name: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (roleOrStatusChanged) {
        await recordAuditLog(
          {
            req,
            actorUserId: req.user!.id,
            actorUsername: req.user!.username,
            action: 'USER_UPDATE_ROLE_STATUS',
            entityType: 'USER',
            entityId: user.id,
            metadata: {
              username: user.username,
              before: { role: existing.role, isActive: existing.isActive },
              after: { role: user.role, isActive: user.isActive },
            },
          },
          tx,
        );
      }

      return user;
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/:id/reset-password', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const input = parseBody(resetPasswordSchema, req.body);

    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, username: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          passwordHash,
          tokenVersion: { increment: 1 },
        },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'USER_RESET_PASSWORD',
          entityType: 'USER',
          entityId: existing.id,
          metadata: { username: existing.username },
        },
        tx,
      );
    });

    res.json({ message: `Password untuk "${existing.username}" berhasil direset.` });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    if (id === req.user!.id) {
      throw new AppError(400, 'SELF_DELETE', 'Anda tidak dapat menghapus akun sendiri.');
    }

    const existing = await prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, username: true, role: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          isActive: false,
          deletedAt: new Date(),
          tokenVersion: { increment: 1 },
        },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'USER_SOFT_DELETE',
          entityType: 'USER',
          entityId: existing.id,
          metadata: { username: existing.username, role: existing.role },
        },
        tx,
      );
    });

    res.json({ message: `Pengguna "${existing.username}" berhasil dihapus.` });
  } catch (err) {
    next(err);
  }
});
