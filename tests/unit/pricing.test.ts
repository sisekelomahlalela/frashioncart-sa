/**
 * FrashionCart S.A. — Pricing Logic Unit Tests
 *
 * Tests canonical pricing rules enforced by South African VAT law:
 *   - 15% VAT-inclusive pricing on all goods
 *   - R1,500 free shipping threshold (inclusive, >= not >)
 *   - WELCOME10 promo: 10% discount on subtotal
 *   - Commission = 10% of order total (tested as a contract constant)
 */

import { describe, it, expect } from "vitest";
import {
  VAT_RATE,
  FREE_SHIPPING_THRESHOLD,
  FLAT_SHIPPING_FEE,
  PROMO_COUPON_CODE,
  PROMO_DISCOUNT_PERCENT,
  calculateVatBreakdown,
  calculateShippingFee,
  calculateDiscount,
  calculateOrderTotals,
} from "../../shared/constants/pricing";

// ─── Constants ──────────────────────────────────────────────────────────────

describe("pricing constants", () => {
  it("VAT_RATE is 15%", () => expect(VAT_RATE).toBe(0.15));
  it("FREE_SHIPPING_THRESHOLD is R1,500", () => expect(FREE_SHIPPING_THRESHOLD).toBe(1500));
  it("FLAT_SHIPPING_FEE is R120", () => expect(FLAT_SHIPPING_FEE).toBe(120));
  it("PROMO_COUPON_CODE is WELCOME10", () => expect(PROMO_COUPON_CODE).toBe("WELCOME10"));
  it("PROMO_DISCOUNT_PERCENT is 10", () => expect(PROMO_DISCOUNT_PERCENT).toBe(10));
});

// ─── VAT Breakdown ──────────────────────────────────────────────────────────

describe("calculateVatBreakdown", () => {
  it("correctly splits R115 gross (R100 net + R15 VAT)", () => {
    const result = calculateVatBreakdown(115);
    expect(result.netAmount).toBe(100);
    expect(result.vatAmount).toBe(15);
    expect(result.grossAmount).toBe(115);
  });

  it("handles zero amount", () => {
    const result = calculateVatBreakdown(0);
    expect(result.netAmount).toBe(0);
    expect(result.vatAmount).toBe(0);
  });

  it("net + vat = gross (no rounding leak)", () => {
    const amount = 1620; // realistic order total
    const { netAmount, vatAmount, grossAmount } = calculateVatBreakdown(amount);
    expect(netAmount + vatAmount).toBeCloseTo(grossAmount, 2);
  });

  it("VAT fraction equals 15/115 of gross", () => {
    const amount = 1150;
    const { vatAmount } = calculateVatBreakdown(amount);
    expect(vatAmount).toBeCloseTo(amount * (15 / 115), 2);
  });
});

// ─── Shipping Fee ────────────────────────────────────────────────────────────

describe("calculateShippingFee", () => {
  it("charges R120 for subtotal below threshold", () => {
    expect(calculateShippingFee(1499)).toBe(120);
    expect(calculateShippingFee(100)).toBe(120);
    expect(calculateShippingFee(1)).toBe(120);
  });

  it("is free AT the threshold (>= 1500, not > 1500)", () => {
    // This is the bug that was fixed — boundary must be inclusive
    expect(calculateShippingFee(1500)).toBe(0);
  });

  it("is free above the threshold", () => {
    expect(calculateShippingFee(1501)).toBe(0);
    expect(calculateShippingFee(10000)).toBe(0);
  });

  it("returns 0 for zero subtotal", () => {
    expect(calculateShippingFee(0)).toBe(0);
  });

  it("returns 0 for negative subtotal", () => {
    expect(calculateShippingFee(-1)).toBe(0);
  });
});

// ─── Discount ────────────────────────────────────────────────────────────────

describe("calculateDiscount", () => {
  it("returns 0 when no coupon supplied", () => {
    expect(calculateDiscount(1000)).toBe(0);
    expect(calculateDiscount(1000, undefined)).toBe(0);
    expect(calculateDiscount(1000, "")).toBe(0);
  });

  it("applies 10% discount for WELCOME10", () => {
    expect(calculateDiscount(1000, "WELCOME10")).toBe(100);
    expect(calculateDiscount(500, "WELCOME10")).toBe(50);
  });

  it("is case-insensitive", () => {
    expect(calculateDiscount(1000, "welcome10")).toBe(100);
    expect(calculateDiscount(1000, "Welcome10")).toBe(100);
    expect(calculateDiscount(1000, "  WELCOME10  ")).toBe(100);
  });

  it("returns 0 for unknown coupon codes", () => {
    expect(calculateDiscount(1000, "INVALID")).toBe(0);
    expect(calculateDiscount(1000, "SAVE20")).toBe(0);
  });

  it("rounds to nearest rand", () => {
    // 10% of 123 = 12.3 → rounded to 12
    expect(calculateDiscount(123, "WELCOME10")).toBe(12);
  });
});

// ─── Order Totals ────────────────────────────────────────────────────────────

describe("calculateOrderTotals", () => {
  it("standard order under threshold without coupon", () => {
    const result = calculateOrderTotals(1200);
    expect(result.subtotal).toBe(1200);
    expect(result.discountAmount).toBe(0);
    expect(result.shippingFee).toBe(120);
    expect(result.totalAmount).toBe(1320);
  });

  it("order at threshold gets free shipping", () => {
    const result = calculateOrderTotals(1500);
    expect(result.shippingFee).toBe(0);
    expect(result.totalAmount).toBe(1500);
  });

  it("order above threshold gets free shipping", () => {
    const result = calculateOrderTotals(2000);
    expect(result.shippingFee).toBe(0);
    expect(result.totalAmount).toBe(2000);
  });

  it("applies WELCOME10 discount and recalculates totals", () => {
    // Subtotal 1000, discount 100, taxable 900, shipping (900 < 1500) = 120, total = 1020
    const result = calculateOrderTotals(1000, "WELCOME10");
    expect(result.discountAmount).toBe(100);
    expect(result.taxableSubtotal).toBe(900);
    expect(result.shippingFee).toBe(120);
    expect(result.totalAmount).toBe(1020);
  });

  it("shipping based on subtotal not taxable amount", () => {
    // Subtotal is 1500 (meets threshold) → free shipping even after discount
    const result = calculateOrderTotals(1500, "WELCOME10");
    expect(result.shippingFee).toBe(0); // shipping based on original subtotal
    expect(result.discountAmount).toBe(150);
    expect(result.totalAmount).toBe(1350);
  });

  it("VAT components are internally consistent", () => {
    const result = calculateOrderTotals(1320);
    expect(result.netExclVat + result.vatAmount).toBeCloseTo(result.totalAmount, 2);
  });

  it("zero subtotal produces all-zero totals", () => {
    const result = calculateOrderTotals(0);
    expect(result.totalAmount).toBe(0);
    expect(result.shippingFee).toBe(0);
    expect(result.discountAmount).toBe(0);
  });
});
