import {
  RECEIPT_LINE_WIDTH,
  type DiscountType,
  type PaymentMethod,
  type TransactionStatus,
} from '../constants/index.js';
import { formatNumberId } from './currency.js';
import { formatWitaDateTime } from './witaDate.js';

export interface ReceiptStoreInfo {
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
}

export interface ReceiptLineItem {
  productName: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface SalesReceiptData {
  store: ReceiptStoreInfo;
  invoiceNumber: string;
  createdAt: Date | string;
  cashierName: string;
  status: TransactionStatus;
  voidReason?: string | null;
  items: ReceiptLineItem[];
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string | null;
  paidAmount: number;
  changeAmount: number;
}

export interface PurchaseNoteData {
  store: ReceiptStoreInfo;
  purchaseNumber: string;
  createdAt: Date | string;
  createdByName: string;
  supplierName?: string | null;
  notes?: string | null;
  items: Array<{
    productName: string;
    qty: number;
    unitCost: number;
    subtotal: number;
  }>;
  totalAmount: number;
}

export function wrapText(text: string, width: number = RECEIPT_LINE_WIDTH): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];

  const words = cleaned.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }

    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= width) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

export function centerText(text: string, width: number = RECEIPT_LINE_WIDTH): string {
  const trimmed = text.trim().slice(0, width);
  const padTotal = Math.max(0, width - trimmed.length);
  const padLeft = Math.floor(padTotal / 2);
  return `${' '.repeat(padLeft)}${trimmed}`;
}

export function padColumns(left: string, right: string, width: number = RECEIPT_LINE_WIDTH): string {
  const rightTrim = right.trim();
  const maxLeft = Math.max(0, width - rightTrim.length - 1);
  const leftTrim = left.trim().slice(0, maxLeft);
  const gap = Math.max(1, width - leftTrim.length - rightTrim.length);
  return `${leftTrim}${' '.repeat(gap)}${rightTrim}`;
}

export function dividerLine(char: '-' | '=' = '-', width: number = RECEIPT_LINE_WIDTH): string {
  return char.repeat(width);
}

export function formatReceiptLines(data: SalesReceiptData, width: number = RECEIPT_LINE_WIDTH): string[] {
  const lines: string[] = [];

  for (const line of wrapText(data.store.storeName, width)) {
    lines.push(centerText(line, width));
  }
  if (data.store.storeAddress) {
    for (const line of wrapText(data.store.storeAddress, width)) {
      lines.push(centerText(line, width));
    }
  }
  if (data.store.storePhone) {
    lines.push(centerText(`HP: ${data.store.storePhone}`, width));
  }

  lines.push(dividerLine('-', width));
  lines.push(`No   : ${data.invoiceNumber}`.slice(0, width));
  lines.push(`Tgl  : ${formatWitaDateTime(data.createdAt)}`.slice(0, width));
  lines.push(`Kasir: ${data.cashierName}`.slice(0, width));
  lines.push(
    data.status === 'VOIDED' ? 'Stat : *** VOIDED ***' : 'Stat : LUNAS',
  );
  if (data.status === 'VOIDED') {
    lines.push(centerText('*** TRANSAKSI DIBATALKAN ***', width));
    if (data.voidReason) {
      for (const reasonLine of wrapText(`Alasan: ${data.voidReason}`, width)) {
        lines.push(reasonLine);
      }
    }
  }

  lines.push(dividerLine('-', width));

  for (const item of data.items) {
    for (const nameLine of wrapText(item.productName, width)) {
      lines.push(nameLine);
    }
    const qtyPrice = `  ${item.qty} x ${formatNumberId(item.unitPrice)}`;
    lines.push(padColumns(qtyPrice, formatNumberId(item.subtotal), width));
  }

  lines.push(dividerLine('-', width));
  lines.push(padColumns('Subtotal', formatNumberId(data.subtotal), width));

  if (data.discountAmount > 0) {
    const discountLabel =
      data.discountType === 'PERCENT' ? `Diskon (${data.discountValue}%)` : 'Diskon';
    lines.push(padColumns(discountLabel, `-${formatNumberId(data.discountAmount)}`, width));
  }

  if (data.taxEnabled && data.taxAmount > 0) {
    lines.push(padColumns(`PPN (${data.taxRate}%)`, formatNumberId(data.taxAmount), width));
  }

  lines.push(dividerLine('=', width));
  lines.push(padColumns('TOTAL', formatNumberId(data.grandTotal), width));
  lines.push(padColumns(data.paymentMethod, formatNumberId(data.paidAmount), width));

  if (data.paymentMethod === 'TUNAI') {
    lines.push(padColumns('KEMBALI', formatNumberId(data.changeAmount), width));
  } else if (data.paymentRef) {
    for (const refLine of wrapText(`Ref: ${data.paymentRef}`, width)) {
      lines.push(refLine);
    }
  }

  lines.push(dividerLine('-', width));
  if (data.store.receiptFooter) {
    for (const rawLine of data.store.receiptFooter.split('\n')) {
      for (const line of wrapText(rawLine, width)) {
        lines.push(centerText(line, width));
      }
    }
  }

  return lines;
}

export function formatPurchaseNoteLines(
  data: PurchaseNoteData,
  width: number = RECEIPT_LINE_WIDTH,
): string[] {
  const lines: string[] = [];

  for (const line of wrapText(data.store.storeName, width)) {
    lines.push(centerText(line, width));
  }
  lines.push(centerText('NOTA PEMBELIAN / MASUK', width));
  lines.push(dividerLine('-', width));
  lines.push(`No    : ${data.purchaseNumber}`.slice(0, width));
  lines.push(`Tgl   : ${formatWitaDateTime(data.createdAt)}`.slice(0, width));
  lines.push(`Oleh  : ${data.createdByName}`.slice(0, width));
  lines.push(`Suppl : ${data.supplierName ?? '-'}`.slice(0, width));
  lines.push(dividerLine('-', width));

  for (const item of data.items) {
    for (const nameLine of wrapText(item.productName, width)) {
      lines.push(nameLine);
    }
    const qtyCost = `  ${item.qty} x ${formatNumberId(item.unitCost)}`;
    lines.push(padColumns(qtyCost, formatNumberId(item.subtotal), width));
  }

  lines.push(dividerLine('-', width));
  lines.push(padColumns('TOTAL', formatNumberId(data.totalAmount), width));
  if (data.notes) {
    for (const noteLine of wrapText(`Catatan: ${data.notes}`, width)) {
      lines.push(noteLine);
    }
  }
  lines.push(dividerLine('-', width));

  return lines;
}
