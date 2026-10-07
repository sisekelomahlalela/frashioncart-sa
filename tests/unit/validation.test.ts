/**
 * FrashionCart S.A. — Validation Schema Unit Tests
 *
 * Tests all Zod schemas for correctness:
 *   - Address schema (SA postal code, phone)
 *   - Product schema (price, stock, colour)
 *   - sanitizeImageUrl (XSS vector prevention)
 *   - sanitizeText (control-character stripping)
 */

import { describe, it, expect } from "vitest";
import {
  addressSchema,
  productSchema,
  sanitizeImageUrl,
  sanitizeText,
  toFieldErrors,
} from "../../shared/validation";

// ─── Address Schema ───────────────────────────────────────────────────────────

describe("addressSchema", () => {
  const validAddr = {
    label: "Home",
    fullName: "Sifiso Ndlovu",
    street: "12 Long Street",
    city: "Cape Town",
    province: "Western Cape",
    postalCode: "8001",
    phone: "+27821234567",
  };

  it("accepts a valid South African address", () => {
    expect(addressSchema.safeParse(validAddr).success).toBe(true);
  });

  it("rejects postal codes that are not 4 digits", () => {
    expect(addressSchema.safeParse({ ...validAddr, postalCode: "12345" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...validAddr, postalCode: "abc" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...validAddr, postalCode: "123" }).success).toBe(false);
  });

  it("accepts valid South African phone formats", () => {
    expect(addressSchema.safeParse({ ...validAddr, phone: "0821234567" }).success).toBe(true);
    expect(addressSchema.safeParse({ ...validAddr, phone: "+27 82 123 4567" }).success).toBe(true);
  });

  it("rejects clearly invalid phone numbers", () => {
    expect(addressSchema.safeParse({ ...validAddr, phone: "123" }).success).toBe(false);
  });
});

// ─── Product Schema ───────────────────────────────────────────────────────────

describe("productSchema", () => {
  const validProduct = {
    name: "Classic Tee",
    price: 299,
    category: "Tops",
    gender: "Unisex" as const,
    stock: 50,
    sizes: ["S", "M", "L"],
    colors: [{ name: "White", hex: "#FFFFFF" }],
  };

  it("accepts a valid product", () => {
    expect(productSchema.safeParse(validProduct).success).toBe(true);
  });

  it("rejects zero price", () => {
    expect(productSchema.safeParse({ ...validProduct, price: 0 }).success).toBe(false);
  });

  it("rejects negative price", () => {
    expect(productSchema.safeParse({ ...validProduct, price: -1 }).success).toBe(false);
  });

  it("rejects negative stock", () => {
    expect(productSchema.safeParse({ ...validProduct, stock: -1 }).success).toBe(false);
  });

  it("requires at least one size", () => {
    expect(productSchema.safeParse({ ...validProduct, sizes: [] }).success).toBe(false);
  });

  it("requires at least one colour", () => {
    expect(productSchema.safeParse({ ...validProduct, colors: [] }).success).toBe(false);
  });

  it("rejects invalid gender", () => {
    expect(productSchema.safeParse({ ...validProduct, gender: "Other" }).success).toBe(false);
  });

  it("rejects discount percentage > 90", () => {
    expect(productSchema.safeParse({ ...validProduct, discountPct: 91 }).success).toBe(false);
  });
});

// ─── sanitizeImageUrl ─────────────────────────────────────────────────────────

describe("sanitizeImageUrl", () => {
  it("allows same-origin paths", () => {
    expect(sanitizeImageUrl("/uploads/image.jpg")).toBe("/uploads/image.jpg");
  });

  it("blocks off-site URLs", () => {
    expect(sanitizeImageUrl("https://cdn.example.com/image.jpg")).toBe("");
  });

  it("allows data:image/ URLs", () => {
    const dataUrl = "data:image/png;base64,abc123";
    expect(sanitizeImageUrl(dataUrl)).toBe(dataUrl);
  });

  it("blocks javascript: XSS vectors", () => {
    expect(sanitizeImageUrl("javascript:alert(1)")).toBe("");
  });

  it("blocks http:// (non-HTTPS)", () => {
    expect(sanitizeImageUrl("http://cdn.example.com/image.jpg")).toBe("");
  });

  it("blocks file:// paths", () => {
    expect(sanitizeImageUrl("file:///etc/passwd")).toBe("");
  });

  it("returns empty string for null/undefined", () => {
    expect(sanitizeImageUrl(null)).toBe("");
    expect(sanitizeImageUrl(undefined)).toBe("");
    expect(sanitizeImageUrl("")).toBe("");
  });
});

// ─── sanitizeText ─────────────────────────────────────────────────────────────

describe("sanitizeText", () => {
  it("passes through normal text", () => {
    expect(sanitizeText("Hello, World!")).toBe("Hello, World!");
  });

  it("strips ASCII control characters", () => {
    const withControl = "Hello\x00World\x1F!";
    expect(sanitizeText(withControl)).toBe("HelloWorld!");
  });

  it("strips DEL character (0x7F)", () => {
    expect(sanitizeText("Hello\x7FWorld")).toBe("HelloWorld");
  });

  it("respects the max length parameter", () => {
    const long = "a".repeat(600);
    expect(sanitizeText(long, 500).length).toBe(500);
    expect(sanitizeText(long, 100).length).toBe(100);
  });

  it("defaults to max 500 characters", () => {
    const long = "a".repeat(600);
    expect(sanitizeText(long).length).toBe(500);
  });
});

// ─── toFieldErrors ────────────────────────────────────────────────────────────

describe("toFieldErrors", () => {
  it("maps Zod errors to a field → message record", () => {
    const result = addressSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = toFieldErrors(result.error);
      expect(typeof errors).toBe("object");
      expect(Object.keys(errors).length).toBeGreaterThan(0);
    }
  });
});
