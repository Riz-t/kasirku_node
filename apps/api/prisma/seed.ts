import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('[Seed] Memulai seeding database kasirku_node...');

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const kasirPasswordHash = await bcrypt.hash('kasir123', 10);

  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: {},
    create: {
      username: 'admin',
      name: 'Administrator',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { username: 'kasir' },
    update: {},
    create: {
      username: 'kasir',
      name: 'Kasir Utama',
      passwordHash: kasirPasswordHash,
      role: 'KASIR',
      isActive: true,
    },
  });

  await prisma.storeSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      storeName: 'Toko KasirKu',
      storeAddress: 'Jl. Contoh No. 12, Makassar',
      storePhone: '0812-3456-7890',
      receiptFooter: 'Terima kasih telah berbelanja!\nBarang yang sudah dibeli tidak dapat ditukar.',
      defaultTaxEnabled: false,
      defaultTaxRate: 11,
      updatedByUserId: admin.id,
    },
  });

  const catMakanan = await prisma.category.upsert({
    where: { name: 'Makanan' },
    update: {},
    create: { name: 'Makanan' },
  });
  const catMinuman = await prisma.category.upsert({
    where: { name: 'Minuman' },
    update: {},
    create: { name: 'Minuman' },
  });
  const catHarian = await prisma.category.upsert({
    where: { name: 'Kebutuhan Harian' },
    update: {},
    create: { name: 'Kebutuhan Harian' },
  });

  const existingSuppliers = await prisma.supplier.findMany({
    where: { deletedAt: null },
    select: { name: true },
  });
  const supplierNames = new Set(existingSuppliers.map((s) => s.name));
  if (!supplierNames.has('PT Sumber Makmur')) {
    await prisma.supplier.create({
      data: {
        name: 'PT Sumber Makmur',
        phone: '0411-555123',
        address: 'Kawasan Industri Makassar Blok A2',
        notes: 'Distributor sembako & makanan instan',
      },
    });
  }
  if (!supplierNames.has('CV Maju Jaya')) {
    await prisma.supplier.create({
      data: {
        name: 'CV Maju Jaya',
        phone: '0813-9876-5432',
        address: 'Jl. Urip Sumoharjo No. 88, Makassar',
        notes: 'Supplier minuman & kebutuhan harian',
      },
    });
  }

  const sampleProducts = [
    {
      name: 'Indomie Goreng Original',
      categoryId: catMakanan.id,
      kodeHarga: 'KH-3500',
      barcode: '8998866200317',
      hargaBeli: 2800,
      hargaJual: 3500,
      stock: 48,
    },
    {
      name: 'Mie Sedaap Goreng',
      categoryId: catMakanan.id,
      kodeHarga: 'KH-3500', // Duplikat kode_harga untuk demonstrasi disambiguasi
      barcode: '8998866200999',
      hargaBeli: 2750,
      hargaJual: 3500,
      stock: 30,
    },
    {
      name: 'Aqua Botol 600ml',
      categoryId: catMinuman.id,
      kodeHarga: 'KH-4000',
      barcode: '8886008101053',
      hargaBeli: 2900,
      hargaJual: 4000,
      stock: 8, // Stok menipis (<= 10)
    },
    {
      name: 'Teh Botol Sosro 350ml',
      categoryId: catMinuman.id,
      kodeHarga: 'KH-5000',
      barcode: '8996001301012',
      hargaBeli: 3600,
      hargaJual: 5000,
      stock: 24,
    },
    {
      name: 'Plastik Kresek Kecil (Pack)',
      categoryId: catHarian.id,
      kodeHarga: 'KH-6000',
      barcode: null, // Tanpa barcode
      hargaBeli: 4200,
      hargaJual: 6000,
      stock: 5, // Stok menipis (<= 10)
    },
    {
      name: 'Gula Pasir 1kg',
      categoryId: catHarian.id,
      kodeHarga: 'KH-18000',
      barcode: '8992761111014',
      hargaBeli: 15500,
      hargaJual: 18000,
      stock: 0, // Stok habis (untuk demo Pembelian Baru stok 0)
    },
  ];

  for (const prod of sampleProducts) {
    const exists = await prisma.product.findFirst({
      where: {
        deletedAt: null,
        OR: [
          ...(prod.barcode ? [{ barcode: prod.barcode }] : []),
          { name: prod.name },
        ],
      },
    });
    if (!exists) {
      await prisma.product.create({
        data: {
          name: prod.name,
          categoryId: prod.categoryId,
          kodeHarga: prod.kodeHarga,
          barcode: prod.barcode,
          hargaBeli: prod.hargaBeli,
          hargaJual: prod.hargaJual,
          stock: prod.stock,
        },
      });
    }
  }

  console.log('[Seed] Selesai! Akun default: admin/admin123 & kasir/kasir123');
}

main()
  .catch((err) => {
    console.error('[Seed] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
