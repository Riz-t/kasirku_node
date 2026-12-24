import { Router } from 'express';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.js';

export const searchRouter = Router();

searchRouter.use(requireAuth);

searchRouter.get('/', async (req, res, next) => {
  try {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQ) {
      res.json({ products: [], transactions: [], purchases: [], suppliers: [] });
      return;
    }

    const q = rawQ.slice(0, 100);
    const isAdmin = req.user!.role === 'ADMIN';

    const [products, transactions, purchases, suppliers] = await Promise.all([
      prisma.product.findMany({
        where: {
          deletedAt: null,
          OR: [
            { name: { contains: q } },
            { barcode: { contains: q } },
            { kodeHarga: { contains: q } },
          ],
        },
        orderBy: { name: 'asc' },
        take: 5,
        select: {
          id: true,
          categoryId: true,
          name: true,
          kodeHarga: true,
          barcode: true,
          hargaBeli: true,
          hargaJual: true,
          stock: true,
          createdAt: true,
          updatedAt: true,
          category: { select: { name: true } },
        },
      }),
      prisma.transaction.findMany({
        where: {
          invoiceNumber: { contains: q },
          ...(isAdmin ? {} : { cashierId: req.user!.id }),
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          invoiceNumber: true,
          grandTotal: true,
          status: true,
          paymentMethod: true,
          createdAt: true,
        },
      }),
      prisma.purchase.findMany({
        where: {
          OR: [
            { purchaseNumber: { contains: q } },
            { supplier: { name: { contains: q } } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          purchaseNumber: true,
          totalAmount: true,
          createdAt: true,
          supplier: { select: { name: true } },
        },
      }),
      isAdmin
        ? prisma.supplier.findMany({
            where: {
              deletedAt: null,
              OR: [{ name: { contains: q } }, { phone: { contains: q } }],
            },
            orderBy: { name: 'asc' },
            take: 5,
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    res.json({
      products: products.map((row) => ({
        id: row.id,
        categoryId: row.categoryId,
        categoryName: row.category?.name ?? null,
        name: row.name,
        kodeHarga: row.kodeHarga,
        barcode: row.barcode,
        hargaBeli: row.hargaBeli,
        hargaJual: row.hargaJual,
        stock: row.stock,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      })),
      transactions,
      purchases: purchases.map((p) => ({
        id: p.id,
        purchaseNumber: p.purchaseNumber,
        supplierName: p.supplier?.name ?? null,
        totalAmount: p.totalAmount,
        createdAt: p.createdAt,
      })),
      suppliers,
    });
  } catch (err) {
    next(err);
  }
});
