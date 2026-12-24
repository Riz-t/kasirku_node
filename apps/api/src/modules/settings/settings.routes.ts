import { Router } from 'express';
import { storeSettingsSchema } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { parseBody } from '../../middleware/validate.js';
import { recordAuditLog } from '../../services/auditLog.js';

export const settingsRouter = Router();

async function getOrCreateSettings() {
  return prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: 'Toko KasirKu',
      storeAddress: null,
      storePhone: null,
      receiptFooter: 'Terima kasih telah berbelanja!',
      defaultTaxEnabled: false,
      defaultTaxRate: 11,
    },
  });
}

// Dibutuhkan oleh Admin maupun Kasir untuk header struk 58mm & default PPN di POS
settingsRouter.get('/public', requireAuth, async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({
      settings: {
        id: settings.id,
        storeName: settings.storeName,
        storeAddress: settings.storeAddress,
        storePhone: settings.storePhone,
        receiptFooter: settings.receiptFooter,
        defaultTaxEnabled: settings.defaultTaxEnabled,
        defaultTaxRate: settings.defaultTaxRate,
      },
    });
  } catch (err) {
    next(err);
  }
});

settingsRouter.get('/', requireAuth, requireRole('ADMIN'), async (_req, res, next) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

settingsRouter.patch('/', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const input = parseBody(storeSettingsSchema, req.body);
    const before = await getOrCreateSettings();

    const updated = await prisma.$transaction(async (tx) => {
      const nextSettings = await tx.storeSetting.update({
        where: { id: 1 },
        data: {
          storeName: input.storeName,
          storeAddress: input.storeAddress ?? null,
          storePhone: input.storePhone ?? null,
          receiptFooter: input.receiptFooter ?? null,
          defaultTaxEnabled: input.defaultTaxEnabled,
          defaultTaxRate: input.defaultTaxRate,
          updatedByUserId: req.user!.id,
        },
      });

      await recordAuditLog(
        {
          req,
          actorUserId: req.user!.id,
          actorUsername: req.user!.username,
          action: 'STORE_SETTINGS_UPDATE',
          entityType: 'STORE_SETTING',
          entityId: 1,
          metadata: {
            before: {
              storeName: before.storeName,
              storeAddress: before.storeAddress,
              storePhone: before.storePhone,
              receiptFooter: before.receiptFooter,
              defaultTaxEnabled: before.defaultTaxEnabled,
              defaultTaxRate: before.defaultTaxRate,
            },
            after: {
              storeName: nextSettings.storeName,
              storeAddress: nextSettings.storeAddress,
              storePhone: nextSettings.storePhone,
              receiptFooter: nextSettings.receiptFooter,
              defaultTaxEnabled: nextSettings.defaultTaxEnabled,
              defaultTaxRate: nextSettings.defaultTaxRate,
            },
          },
        },
        tx,
      );

      return nextSettings;
    });

    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});
