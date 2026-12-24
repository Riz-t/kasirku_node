import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { changePasswordSchema, updateProfileSchema } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import {
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.patch('/', async (req, res, next) => {
  try {
    const input = parseBody(updateProfileSchema, req.body);
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: { name: input.name },
      select: { id: true, username: true, name: true, role: true },
    });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

profileRouter.post('/change-password', async (req, res, next) => {
  try {
    const input = parseBody(changePasswordSchema, req.body);
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        username: true,
        role: true,
        passwordHash: true,
        tokenVersion: true,
      },
    });
    if (!user) {
      throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    }

    const match = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!match) {
      throw new AppError(400, 'WRONG_PASSWORD', 'Password saat ini tidak sesuai.');
    }

    const nextHash = await bcrypt.hash(input.newPassword, 10);
    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: nextHash,
          tokenVersion: { increment: 1 },
        },
        select: { id: true, username: true, role: true, tokenVersion: true },
      });
      await recordAuditLog(
        {
          req,
          actorUserId: user.id,
          actorUsername: user.username,
          action: 'PASSWORD_CHANGE',
          entityType: 'USER',
          entityId: user.id,
        },
        tx,
      );
      return row;
    });

    const newToken = signSessionToken({
      sub: updated.id,
      role: updated.role,
      tv: updated.tokenVersion,
    });
    setSessionCookie(res, newToken);

    res.json({ message: 'Password berhasil diperbarui.' });
  } catch (err) {
    next(err);
  }
});
