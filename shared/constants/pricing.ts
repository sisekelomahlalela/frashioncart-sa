/**
 * FrashionCart S.A. — Canonical Pricing, VAT, and Shipping Configuration
 * Enforces South African 15% VAT-inclusive tax rules, R1,500 shipping threshold, and promo logic.
 */

export const VAT_RATE = 0.15; // 15% SA VAT (inclusive)
export const FREE_SHIPPING_THRESHOLD = 1500; // ZAR
export const FLAT_SHIPPING_FEE = 120; // ZAR
export const PROMO_COUPON_CODE = "WELCOME10";
export const PROMO_DISCOUNT_PERCENT = 10; // 10% subtotal discount
export const PLATFORM_COMMISSION_PERCENT = 10; // 10% standard marketplace commission rate

/**
 * Calculates South African VAT breakdown for a VAT-inclusive amount.
 * In SA VAT-inclusive pricing: Net = Amount / 1.15, VAT = Amount - Net (Fraction: 15/115)
 */
export function calculateVatBreakdown(amountInclusive: number) {
  const netAmount = Math.round((amountInclusive / (1 + VAT_RATE)) * 100) / 100;
  const vatAmount = Math.round((amountInclusive - netAmount) * 100) / 100;
  return {
    netAmount,
    vatAmount,
    grossAmount: amountInclusive,
  };
}

/**
 * Centralized shipping fee calculation.
 */
export function calculateShippingFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
}

/**
 * Centralized discount calculation.
 */
export function calculateDiscount(subtotal: number, couponCode?: string): number {
  if (!couponCode) return 0;
  if (couponCode.trim().toUpperCase() === PROMO_COUPON_CODE) {
    return Math.round(subtotal * (PROMO_DISCOUNT_PERCENT / 100));
  }
  return 0;
}

/**
 * Computes full order totals mathematically matching SA tax law and checkout expectations.
 */
export function calculateOrderTotals(subtotal: number, couponCode?: string) {
  const discountAmount = calculateDiscount(subtotal, couponCode);
  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const shippingFee = calculateShippingFee(subtotal);
  const totalAmount = taxableSubtotal + shippingFee;

  // VAT is 15% inclusive on all taxable fashion goods and shipping in South Africa
  const vatBreakdown = calculateVatBreakdown(totalAmount);

  return {
    subtotal,
    discountAmount,
    taxableSubtotal,
    shippingFee,
    totalAmount,
    netExclVat: vatBreakdown.netAmount,
    vatAmount: vatBreakdown.vatAmount,
  };
}
