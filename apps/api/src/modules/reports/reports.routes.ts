import { Router } from 'express';
import { reportQuerySchema } from '@kasirku/shared';
import { requireAuth } from '../../middleware/auth.js';
import { parseQuery } from '../../middleware/validate.js';
import {
  buildPurchasesPdfBuffer,
  buildSalesPdfBuffer,
} from '../../services/exportPdf.js';
import {
  buildPurchasesWorkbookBuffer,
  buildSalesWorkbookBuffer,
} from '../../services/exportXlsx.js';
import {
  getPurchasesReportData,
  getSalesReportData,
  getStoreName,
  resolveReportDateRange,
} from '../../services/reportData.js';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

reportsRouter.get('/sales', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const report = await getSalesReportData(
      range.startDate,
      range.endDate,
      range.startUtc,
      range.endUtc,
    );
    res.json(report);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/sales/export.xlsx', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const [report, storeName] = await Promise.all([
      getSalesReportData(range.startDate, range.endDate, range.startUtc, range.endUtc),
      getStoreName(),
    ]);
    const buffer = await buildSalesWorkbookBuffer(report, storeName);
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-penjualan-${range.startDate}_sd_${range.endDate}.xlsx"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/sales/export.pdf', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const [report, storeName] = await Promise.all([
      getSalesReportData(range.startDate, range.endDate, range.startUtc, range.endUtc),
      getStoreName(),
    ]);
    const buffer = await buildSalesPdfBuffer(report, storeName);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-penjualan-${range.startDate}_sd_${range.endDate}.pdf"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/purchases', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const report = await getPurchasesReportData(
      range.startDate,
      range.endDate,
      range.startUtc,
      range.endUtc,
    );
    res.json(report);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/purchases/export.xlsx', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const [report, storeName] = await Promise.all([
      getPurchasesReportData(range.startDate, range.endDate, range.startUtc, range.endUtc),
      getStoreName(),
    ]);
    const buffer = await buildPurchasesWorkbookBuffer(report, storeName);
    res.setHeader('Content-Type', XLSX_MIME);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-pembelian-${range.startDate}_sd_${range.endDate}.xlsx"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/purchases/export.pdf', async (req, res, next) => {
  try {
    const q = parseQuery(reportQuerySchema, req.query);
    const range = resolveReportDateRange(q.startDate, q.endDate);
    const [report, storeName] = await Promise.all([
      getPurchasesReportData(range.startDate, range.endDate, range.startUtc, range.endUtc),
      getStoreName(),
    ]);
    const buffer = await buildPurchasesPdfBuffer(report, storeName);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="laporan-pembelian-${range.startDate}_sd_${range.endDate}.pdf"`,
    );
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});
