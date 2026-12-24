import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { auditLogsQuerySchema, getWitaDayRangeUtc } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseQuery } from '../../middleware/validate.js';

export const auditLogsRouter = Router();

auditLogsRouter.use(requireAuth, requireRole('ADMIN'));

const ALLOWED_SORT = new Set(['createdAt', 'action', 'actorUsername', 'entityType']);

auditLogsRouter.get('/', async (req, res, next) => {
  try {
    const query = parseQuery(auditLogsQuerySchema, req.query);
    const where: Prisma.AuditLogWhereInput = {};

    if (query.actorUserId) {
      where.actorUserId = query.actorUserId;
    }
    if (query.action) {
      where.action = query.action;
    }
    if (query.entityType) {
      where.entityType = query.entityType;
    }
    if (query.search) {
      where.OR = [
        { actorUsername: { contains: query.search } },
        { action: { contains: query.search } },
        { entityType: { contains: query.search } },
        { entityId: { contains: query.search } },
      ];
    }

    if (query.startDate || query.endDate) {
      const createdAt: Prisma.DateTimeFilter = {};
      try {
        if (query.startDate) {
          createdAt.gte = getWitaDayRangeUtc(query.startDate).start;
        }
        if (query.endDate) {
          createdAt.lte = getWitaDayRangeUtc(query.endDate).end;
        }
      } catch (dateErr) {
        throw new AppError(400, 'INVALID_DATE', (dateErr as Error).message);
      }
      where.createdAt = createdAt;
    }

    const sortField = query.sortBy && ALLOWED_SORT.has(query.sortBy) ? query.sortBy : 'createdAt';
    const orderBy = { [sortField]: query.sortDir } as Prisma.AuditLogOrderByWithRelationInput;

    const [total, items] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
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
