import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthUser, Role } from '@kasirku/shared';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError } from './errorHandler.js';

export interface SessionJwtPayload {
  sub: number;
  role: Role;
  tv: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000; // 12 jam

export function signSessionToken(payload: SessionJwtPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: '12h',
  });
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_MS,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(env.COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[env.COOKIE_NAME];
    if (typeof rawToken !== 'string' || !rawToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu.');
    }

    let decoded: SessionJwtPayload;
    try {
      const verified = jwt.verify(rawToken, env.JWT_SECRET) as unknown;
      if (
        !verified ||
        typeof verified !== 'object' ||
        typeof (verified as SessionJwtPayload).sub !== 'number' ||
        typeof (verified as SessionJwtPayload).tv !== 'number'
      ) {
        throw new Error('Invalid token shape');
      }
      decoded = verified as SessionJwtPayload;
    } catch {
      throw new AppError(401, 'INVALID_SESSION', 'Sesi tidak valid atau sudah berakhir.');
    }

    const user = await prisma.user.findFirst({
      where: {
        id: decoded.sub,
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        tokenVersion: true,
      },
    });

    if (!user || !user.isActive || user.tokenVersion !== decoded.tv) {
      throw new AppError(401, 'SESSION_REVOKED', 'Sesi Anda telah berakhir. Silakan login kembali.');
    }

    req.user = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Silakan login terlebih dahulu.'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki izin untuk mengakses fitur ini.'));
      return;
    }
    next();
  };
}
