import ExcelJS from 'exceljs';
import {
  formatWitaDateTime,
  type PurchasesReportDto,
  type SalesReportDto,
} from '@kasirku/shared';

const RUPIAH_FMT = '"Rp"#,##0';

export async function buildSalesWorkbookBuffer(
  report: SalesReportDto,
  storeName: string,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'KasirKu POS';
  const ws = wb.addWorksheet('Laporan Penjualan');

  ws.mergeCells('A1:J1');
  ws.getCell('A1').value = `${storeName} — Laporan Penjualan`;
  ws.getCell('A1').font = { bold: true, size: 14 };

  ws.mergeCells('A2:J2');
  ws.getCell('A2').value = `Periode (WITA): ${report.startDate} s.d. ${report.endDate}`;
  ws.getCell('A2').font = { italic: true, size: 11 };

  ws.addRow([]);
  const headerRow = ws.addRow([
    'No. Nota',
    'Waktu (WITA)',
    'Kasir',
    'Status',
    'Metode Bayar',
    'Subtotal',
    'Diskon',
    'PPN',
    'Grand Total',
    'Ref',
  ]);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
    cell.alignment = { vertical: 'middle' };
  });

  for (const item of report.items) {
    const r = ws.addRow([
      item.invoiceNumber,
      formatWitaDateTime(item.createdAt),
      item.cashierName,
      item.status,
      item.paymentMethod,
      item.subtotal,
      item.discountAmount,
      item.taxAmount,
      item.grandTotal,
      item.paymentRef ?? '-',
    ]);
    for (const colIdx of [6, 7, 8, 9]) {
      r.getCell(colIdx).numFmt = RUPIAH_FMT;
    }
    if (item.status === 'VOIDED') {
      r.font = { italic: true, color: { argb: 'FF991B1B' } };
    }
  }

  ws.addRow([]);
  const sumActive = ws.addRow([
    'TOTAL AKTIF (COMPLETED)',
    `${report.summary.activeCount} trx`,
    '',
    '',
    '',
    report.summary.subtotalTotal,
    report.summary.discountTotal,
    report.summary.taxTotal,
    report.summary.grandTotal,
    '',
  ]);
  sumActive.font = { bold: true };
  for (const colIdx of [6, 7, 8, 9]) {
    sumActive.getCell(colIdx).numFmt = RUPIAH_FMT;
  }

  const sumVoid = ws.addRow([
    'TOTAL VOIDED (DIKECUALIKAN)',
    `${report.summary.voidedCount} trx`,
    '',
    '',
    '',
    '',
    '',
    '',
    report.summary.voidedAmount,
    '',
  ]);
  sumVoid.font = { italic: true, color: { argb: 'FF991B1B' } };
  sumVoid.getCell(9).numFmt = RUPIAH_FMT;

  ws.columns = [
    { width: 22 },
    { width: 22 },
    { width: 18 },
    { width: 12 },
    { width: 14 },
    { width: 15 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 18 },
  ];

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}

export async function buildPurchasesWorkbookBuffer(
  report: PurchasesReportDto,
  storeName: string,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'KasirKu POS';
  const ws = wb.addWorksheet('Laporan Pembelian');

  ws.mergeCells('A1:G1');
  ws.getCell('A1').value = `${storeName} — Laporan Pembelian (Stok Masuk)`;
  ws.getCell('A1').font = { bold: true, size: 14 };

  ws.mergeCells('A2:G2');
  ws.getCell('A2').value = `Periode (WITA): ${report.startDate} s.d. ${report.endDate}`;
  ws.getCell('A2').font = { italic: true, size: 11 };

  ws.addRow([]);
  const headerRow = ws.addRow([
    'No. Nota',
    'Waktu (WITA)',
    'Supplier',
    'Dicatat Oleh',
    'Total Qty',
    'Total Nominal',
    'Catatan',
  ]);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF047857' } };
    cell.alignment = { vertical: 'middle' };
  });

  for (const item of report.items) {
    const r = ws.addRow([
      item.purchaseNumber,
      formatWitaDateTime(item.createdAt),
      item.supplierName ?? 'Tanpa Supplier',
      item.createdByName,
      item.totalQty,
      item.totalAmount,
      item.notes ?? '-',
    ]);
    r.getCell(6).numFmt = RUPIAH_FMT;
  }

  ws.addRow([]);
  const sumRow = ws.addRow([
    'TOTAL PEMBELIAN',
    `${report.summary.purchaseCount} nota`,
    '',
    '',
    report.summary.totalQty,
    report.summary.totalAmount,
    '',
  ]);
  sumRow.font = { bold: true };
  sumRow.getCell(6).numFmt = RUPIAH_FMT;

  ws.columns = [
    { width: 22 },
    { width: 22 },
    { width: 22 },
    { width: 18 },
    { width: 12 },
    { width: 16 },
    { width: 28 },
  ];

  const arr = await wb.xlsx.writeBuffer();
  return Buffer.from(arr);
}
