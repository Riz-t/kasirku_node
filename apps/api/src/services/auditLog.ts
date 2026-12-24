import type { Prisma, PrismaClient } from '@prisma/client';
import type { Request } from 'express';
import type { AuditAction } from '@kasirku/shared';
import { prisma } from '../config/prisma.js';

type PrismaLike = PrismaClient | Prisma.TransactionClient;

export interface RecordAuditLogInput {
  req?: Request;
  actorUserId?: number | null;
  actorUsername: string;
  action: AuditAction | string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown> | null;
}

export async function recordAuditLog(
  input: RecordAuditLogInput,
  db: PrismaLike = prisma,
): Promise<void> {
  const ipAddress = input.req
    ? (input.req.ip ?? input.req.socket?.remoteAddress ?? null)?.slice(0, 64) ?? null
    : null;
  const userAgent = input.req?.get('user-agent')?.slice(0, 255) ?? null;

  await db.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername.slice(0, 64),
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId !== undefined && input.entityId !== null ? String(input.entityId) : null,
      metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress,
      userAgent,
    },
  });
}
