import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { loginSchema } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import {
  clearSessionCookie,
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { loginRateLimiter } from '../../middleware/rateLimit.js';
import { parseBody } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const authRouter = Router();

authRouter.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const input = parseBody(loginSchema, req.body);

    const user = await prisma.user.findFirst({
      where: {
        username: input.username,
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        name: true,
        passwordHash: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      await recordAuditLog({
        req,
        actorUserId: null,
        actorUsername: input.username,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'USER',
        metadata: { reason: 'USER_NOT_FOUND' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah.');
    }

    if (!user.isActive) {
      await recordAuditLog({
        req,
        actorUserId: user.id,
        actorUsername: user.username,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { reason: 'ACCOUNT_INACTIVE' },
      });
      throw new AppError(401, 'ACCOUNT_INACTIVE', 'Akun Anda sedang dinonaktifkan.');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      await recordAuditLog({
        req,
        actorUserId: user.id,
        actorUsername: user.username,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'USER',
        entityId: user.id,
        metadata: { reason: 'WRONG_PASSWORD' },
      });
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Username atau password salah.');
    }

    const token = signSessionToken({
      sub: user.id,
      role: user.role,
      tv: user.tokenVersion,
    });
    setSessionCookie(res, token);

    await recordAuditLog({
      req,
      actorUserId: user.id,
      actorUsername: user.username,
      action: 'AUTH_LOGIN',
      entityType: 'USER',
      entityId: user.id,
    });

    res.json({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const user = req.user!;
    clearSessionCookie(res);
    await recordAuditLog({
      req,
      actorUserId: user.id,
      actorUsername: user.username,
      action: 'AUTH_LOGOUT',
      entityType: 'USER',
      entityId: user.id,
    });
    res.json({ message: 'Logout berhasil.' });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
