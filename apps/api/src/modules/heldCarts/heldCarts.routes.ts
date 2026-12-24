import { Router } from 'express';
import { createHeldCartSchema } from '@kasirku/shared';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errorHandler.js';
import { parseBody, parseIdParam } from '../../middleware/validate.js';

export const heldCartsRouter = Router();

heldCartsRouter.use(requireAuth);

function consolidateItems(items: Array<{ productId: number; qty: number }>) {
  const map = new Map<number, number>();
  for (const item of items) {
    map.set(item.productId, (map.get(item.productId) ?? 0) + item.qty);
  }
  return Array.from(map.entries()).map(([productId, qty]) => ({ productId, qty }));
}

heldCartsRouter.get('/', async (_req, res, next) => {
  try {
    const carts = await prisma.heldCart.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { name: true } },
        items: {
          select: {
            qty: true,
            snapshotPrice: true,
            product: { select: { hargaJual: true } },
          },
        },
      },
    });

    res.json({
      items: carts.map((c) => {
        const totalQty = c.items.reduce((sum, i) => sum + i.qty, 0);
        const estimatedSubtotal = c.items.reduce((sum, i) => sum + i.qty * i.product.hargaJual, 0);
        return {
          id: c.id,
          label: c.label,
          createdByUserId: c.createdByUserId,
          createdByName: c.createdBy.name,
          discountType: c.discountType,
          discountValue: c.discountValue,
          taxEnabled: c.taxEnabled,
          taxRate: c.taxRate,
          itemCount: c.items.length,
          totalQty,
          estimatedSubtotal,
          createdAt: c.createdAt,
          updatedAt: c.updatedAt,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

heldCartsRouter.post('/', async (req, res, next) => {
  try {
    const input = parseBody(createHeldCartSchema, req.body);
    const merged = consolidateItems(input.items);

    const products = await prisma.product.findMany({
      where: {
        id: { in: merged.map((i) => i.productId) },
        deletedAt: null,
      },
      select: { id: true, hargaJual: true },
    });

    if (products.length !== merged.length) {
      throw new AppError(400, 'PRODUCT_NOT_FOUND', 'Ada produk di keranjang yang tidak valid atau sudah dihapus.');
    }

    const priceMap = new Map(products.map((p) => [p.id, p.hargaJual]));

    const created = await prisma.heldCart.create({
      data: {
        label: input.label ?? null,
        createdByUserId: req.user!.id,
        discountType: input.discountType,
        discountValue: input.discountValue,
        taxEnabled: input.taxEnabled,
        taxRate: input.taxRate,
        items: {
          create: merged.map((i) => ({
            productId: i.productId,
            qty: i.qty,
            snapshotPrice: priceMap.get(i.productId) ?? 0,
          })),
        },
      },
      include: {
        createdBy: { select: { name: true } },
        items: { select: { qty: true, snapshotPrice: true } },
      },
    });

    res.status(201).json({
      heldCart: {
        id: created.id,
        label: created.label,
        createdByUserId: created.createdByUserId,
        createdByName: created.createdBy.name,
        discountType: created.discountType,
        discountValue: created.discountValue,
        taxEnabled: created.taxEnabled,
        taxRate: created.taxRate,
        itemCount: created.items.length,
        totalQty: created.items.reduce((s, i) => s + i.qty, 0),
        estimatedSubtotal: created.items.reduce((s, i) => s + i.qty * i.snapshotPrice, 0),
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

heldCartsRouter.post('/:id/resume', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);

    const result = await prisma.$transaction(async (tx) => {
      const cart = await tx.heldCart.findUnique({
        where: { id },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  categoryId: true,
                  name: true,
                  kodeHarga: true,
                  barcode: true,
                  hargaBeli: true,
                  hargaJual: true,
                  stock: true,
                  deletedAt: true,
                  createdAt: true,
                  updatedAt: true,
                  category: { select: { name: true } },
                },
              },
            },
          },
        },
      });

      if (!cart) {
        throw new AppError(404, 'HELD_CART_NOT_FOUND', 'Slot keranjang tertunda tidak ditemukan.');
      }

      const warnings: string[] = [];
      const resumedItems = [];

      for (const line of cart.items) {
        const p = line.product;
        if (p.deletedAt !== null) {
          warnings.push(`"${p.name}" telah dihapus dan dikeluarkan dari keranjang.`);
          continue;
        }
        if (p.stock <= 0) {
          warnings.push(`Stok "${p.name}" saat ini habis (0).`);
          continue;
        }

        let qty = line.qty;
        if (qty > p.stock) {
          warnings.push(`Qty "${p.name}" disesuaikan dari ${qty} menjadi ${p.stock} mengikuti sisa stok.`);
          qty = p.stock;
        }
        if (p.hargaJual !== line.snapshotPrice) {
          warnings.push(`Harga jual "${p.name}" berubah sejak keranjang ditahan.`);
        }

        resumedItems.push({
          product: {
            id: p.id,
            categoryId: p.categoryId,
            categoryName: p.category?.name ?? null,
            name: p.name,
            kodeHarga: p.kodeHarga,
            barcode: p.barcode,
            hargaBeli: p.hargaBeli,
            hargaJual: p.hargaJual,
            stock: p.stock,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
          },
          qty,
        });
      }

      await tx.heldCart.delete({ where: { id } });

      return {
        label: cart.label,
        discountType: cart.discountType,
        discountValue: cart.discountValue,
        taxEnabled: cart.taxEnabled,
        taxRate: cart.taxRate,
        items: resumedItems,
        warnings,
      };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

heldCartsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = parseIdParam(req.params.id);
    const existing = await prisma.heldCart.findUnique({ where: { id }, select: { id: true } });
    if (!existing) {
      throw new AppError(404, 'HELD_CART_NOT_FOUND', 'Slot keranjang tertunda tidak ditemukan.');
    }
    await prisma.heldCart.delete({ where: { id } });
    res.json({ message: 'Keranjang tertunda dihapus.' });
  } catch (err) {
    next(err);
  }
});
