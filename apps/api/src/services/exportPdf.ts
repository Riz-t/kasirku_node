import PDFDocument from 'pdfkit';
import {
  formatRupiah,
  formatWitaDateTime,
  type PurchasesReportDto,
  type SalesReportDto,
} from '@kasirku/shared';

function renderPdf(build: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    build(doc);
    doc.end();
  });
}

export function buildSalesPdfBuffer(report: SalesReportDto, storeName: string): Promise<Buffer> {
  return renderPdf((doc) => {
    doc.fontSize(15).font('Helvetica-Bold').text(`${storeName} — Laporan Penjualan`);
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#475569')
      .text(`Periode (WITA): ${report.startDate} s.d. ${report.endDate}`);
    doc.moveDown(0.8);

    // Ringkasan
    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10).text('Ringkasan');
    doc
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Transaksi Aktif: ${report.summary.activeCount}  |  Subtotal: ${formatRupiah(report.summary.subtotalTotal)}  |  Diskon: ${formatRupiah(report.summary.discountTotal)}  |  PPN: ${formatRupiah(report.summary.taxTotal)}`,
      )
      .text(
        `Grand Total Bersih: ${formatRupiah(report.summary.grandTotal)}  |  Voided (dikecualikan): ${report.summary.voidedCount} trx (${formatRupiah(report.summary.voidedAmount)})`,
      );
    doc.moveDown(0.8);

    // Header tabel
    const startX = 40;
    const drawHeader = (y: number) => {
      doc.rect(startX, y, 515, 18).fill('#047857');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8);
      doc.text('No. Nota', startX + 4, y + 5, { width: 95 });
      doc.text('Waktu (WITA)', startX + 100, y + 5, { width: 100 });
      doc.text('Kasir', startX + 202, y + 5, { width: 70 });
      doc.text('Status', startX + 274, y + 5, { width: 58 });
      doc.text('Metode', startX + 334, y + 5, { width: 55 });
      doc.text('Total', startX + 390, y + 5, { width: 120, align: 'right' });
    };

    let y = doc.y;
    drawHeader(y);
    y += 22;

    doc.font('Helvetica').fontSize(8);
    for (const item of report.items) {
      if (y > 760) {
        doc.addPage();
        y = 40;
        drawHeader(y);
        y += 22;
      }
      doc.fillColor(item.status === 'VOIDED' ? '#991b1b' : '#0f172a');
      doc.text(item.invoiceNumber, startX + 4, y, { width: 95 });
      doc.text(formatWitaDateTime(item.createdAt), startX + 100, y, { width: 100 });
      doc.text(item.cashierName, startX + 202, y, { width: 70, lineBreak: false });
      doc.text(item.status, startX + 274, y, { width: 58 });
      doc.text(item.paymentMethod, startX + 334, y, { width: 55 });
      doc.text(formatRupiah(item.grandTotal), startX + 390, y, { width: 120, align: 'right' });
      y += 16;
    }

    if (report.items.length === 0) {
      doc.fillColor('#64748b').text('Tidak ada transaksi pada rentang tanggal ini.', startX + 4, y);
    }
  });
}

export function buildPurchasesPdfBuffer(
  report: PurchasesReportDto,
  storeName: string,
): Promise<Buffer> {
  return renderPdf((doc) => {
    doc.fontSize(15).font('Helvetica-Bold').text(`${storeName} — Laporan Pembelian`);
    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#475569')
      .text(`Periode (WITA): ${report.startDate} s.d. ${report.endDate}`);
    doc.moveDown(0.8);

    doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10).text('Ringkasan');
    doc
      .font('Helvetica')
      .fontSize(9)
      .text(
        `Jumlah Nota: ${report.summary.purchaseCount}  |  Total Unit Masuk: ${report.summary.totalQty}  |  Total Pembelian: ${formatRupiah(report.summary.totalAmount)}`,
      );
    doc.moveDown(0.8);

    const startX = 40;
    const drawHeader = (y: number) => {
      doc.rect(startX, y, 515, 18).fill('#047857');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8);
      doc.text('No. Nota', startX + 4, y + 5, { width: 95 });
      doc.text('Waktu (WITA)', startX + 100, y + 5, { width: 100 });
      doc.text('Supplier', startX + 202, y + 5, { width: 110 });
      doc.text('Oleh', startX + 314, y + 5, { width: 70 });
      doc.text('Qty', startX + 386, y + 5, { width: 35, align: 'right' });
      doc.text('Total', startX + 422, y + 5, { width: 88, align: 'right' });
    };

    let y = doc.y;
    drawHeader(y);
    y += 22;

    doc.font('Helvetica').fontSize(8).fillColor('#0f172a');
    for (const item of report.items) {
      if (y > 760) {
        doc.addPage();
        y = 40;
        drawHeader(y);
        y += 22;
      }
      doc.text(item.purchaseNumber, startX + 4, y, { width: 95 });
      doc.text(formatWitaDateTime(item.createdAt), startX + 100, y, { width: 100 });
      doc.text(item.supplierName ?? 'Tanpa Supplier', startX + 202, y, { width: 110, lineBreak: false });
      doc.text(item.createdByName, startX + 314, y, { width: 70, lineBreak: false });
      doc.text(String(item.totalQty), startX + 386, y, { width: 35, align: 'right' });
      doc.text(formatRupiah(item.totalAmount), startX + 422, y, { width: 88, align: 'right' });
      y += 16;
    }

    if (report.items.length === 0) {
      doc.fillColor('#64748b').text('Tidak ada pembelian pada rentang tanggal ini.', startX + 4, y);
    }
  });
}
