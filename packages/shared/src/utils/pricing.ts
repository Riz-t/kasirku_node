import type { DiscountType } from '../constants/index.js';

export interface PricingCalculationInput {
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  taxEnabled: boolean;
  taxRate: number;
}

export interface PricingCalculationResult {
  subtotal: number;
  discountType: DiscountType;
  discountValue: number;
  discountAmount: number;
  taxableBase: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  grandTotal: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function calculateTransactionTotals(input: PricingCalculationInput): PricingCalculationResult {
  const subtotal = Math.max(0, Math.round(input.subtotal));
  const discountType = input.discountType;
  let normalizedDiscountValue = 0;
  let discountAmount = 0;

  if (discountType === 'NOMINAL') {
    normalizedDiscountValue = clamp(Math.round(input.discountValue), 0, subtotal);
    discountAmount = normalizedDiscountValue;
  } else if (discountType === 'PERCENT') {
    normalizedDiscountValue = clamp(Math.round(input.discountValue), 0, 100);
    discountAmount = Math.round((subtotal * normalizedDiscountValue) / 100);
  }

  const taxableBase = Math.max(0, subtotal - discountAmount);
  const taxEnabled = Boolean(input.taxEnabled);
  const taxRate = taxEnabled ? clamp(Math.round(input.taxRate), 0, 100) : 0;
  const taxAmount = taxEnabled ? Math.round((taxableBase * taxRate) / 100) : 0;
  const grandTotal = taxableBase + taxAmount;

  return {
    subtotal,
    discountType,
    discountValue: normalizedDiscountValue,
    discountAmount,
    taxableBase,
    taxEnabled,
    taxRate,
    taxAmount,
    grandTotal,
  };
}
