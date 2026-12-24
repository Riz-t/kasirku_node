import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { WITA_TIMEZONE, formatWitaDateTime } from '@kasirku/shared';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { auditLogsRouter } from './modules/auditLogs/auditLogs.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { categoriesRouter } from './modules/categories/categories.routes.js';
import { dashboardRouter } from './modules/dashboard/dashboard.routes.js';
import { heldCartsRouter } from './modules/heldCarts/heldCarts.routes.js';
import { productsRouter } from './modules/products/products.routes.js';
import { profileRouter } from './modules/profile/profile.routes.js';
import { purchasesRouter } from './modules/purchases/purchases.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { searchRouter } from './modules/search/search.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { suppliersRouter } from './modules/suppliers/suppliers.routes.js';
import { transactionsRouter } from './modules/transactions/transactions.routes.js';
import { usersRouter } from './modules/users/users.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/v1/health', async (_req, res) => {
    const now = new Date();
    let database: 'connected' | 'disconnected' = 'disconnected';
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    } catch {
      database = 'disconnected';
    }

    res.status(database === 'connected' ? 200 : 503).json({
      status: database === 'connected' ? 'ok' : 'degraded',
      service: 'kasirku-api',
      database,
      timezone: WITA_TIMEZONE,
      witaTime: formatWitaDateTime(now),
      timestamp: now.toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/profile', profileRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/api/v1/audit-logs', auditLogsRouter);
  app.use('/api/v1/categories', categoriesRouter);
  app.use('/api/v1/suppliers', suppliersRouter);
  app.use('/api/v1/products', productsRouter);
  app.use('/api/v1/held-carts', heldCartsRouter);
  app.use('/api/v1/transactions', transactionsRouter);
  app.use('/api/v1/purchases', purchasesRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/search', searchRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
