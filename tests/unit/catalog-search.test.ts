import { describe, expect, it } from "vitest";
import { PRODUCTS } from "../../frontend/src/lib/mock-data";
import {
  mergeSearchProducts,
  searchLocalProducts,
  type CatalogProduct,
} from "../../frontend/src/lib/catalog-search";

describe("searchLocalProducts", () => {
  it.each([
    ["black", "The Black Wool Suit"],
    ["black suit", "The Black Wool Suit"],
    ["women", "Ivory Ribbed Cashmere Knit"],
    ["cashmere", "Ivory Ribbed Cashmere Knit"],
    ["silk", "Pleated Silk Midi Skirt"],
    ["sneakers", "Court Sneakers, Cream"],
    ["cream", "Court Sneakers, Cream"],
    ["footwear", "Court Sneakers, Cream"],
    ["menswear", "The Black Wool Suit"],
  ])("finds visible mock products for %s", (query, expectedName) => {
    expect(searchLocalProducts(PRODUCTS, query)[0]?.name).toBe(expectedName);
  });

  it("matches every visible product for a brand query", () => {
    const results = searchLocalProducts(PRODUCTS, "Maison Noir");

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((product) => product.brand === "Maison Noir")).toBe(true);
  });

  it("ignores repeated whitespace, matches partial words, and ranks product names first", () => {
    const results = searchLocalProducts(PRODUCTS, "  black   su ");

    expect(results[0]?.name).toBe("The Black Wool Suit");
    expect(searchLocalProducts(PRODUCTS, "cashm")[0]?.name).toBe("Ivory Ribbed Cashmere Knit");
  });

  it("returns no products for terms that do not all match", () => {
    expect(searchLocalProducts(PRODUCTS, "black summer dress")).toEqual([]);
  });
});

describe("mergeSearchProducts", () => {
  it("keeps existing IDs and removes duplicate local and Supabase products", () => {
    const localProduct = PRODUCTS.find((product) => product.id === "2");
    if (!localProduct) throw new Error("Expected the visible mock suit fixture.");
    const catalogProduct: CatalogProduct = {
      id: localProduct.id,
      name: "The Black Wool Suit",
      slug: "the-black-wool-suit",
      description: localProduct.description,
      tags: [],
      base_price: localProduct.price,
      sale_price: null,
      currency: "ZAR",
      average_rating: 4.9,
      total_reviews: 0,
      category_name: localProduct.category,
      category_slug: "menswear",
      brand_name: localProduct.brand,
      brand_slug: localProduct.brandSlug,
      seller_store_name: localProduct.brand,
      seller_store_slug: localProduct.brandSlug,
      primary_image_url: localProduct.image,
      in_stock: true,
      available_stock: localProduct.stock,
      sizes: localProduct.sizes,
      colors: localProduct.colors,
      gender: localProduct.gender,
    };

    const results = mergeSearchProducts([localProduct], [catalogProduct], "black suit");

    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe("2");
  });

  it("converts and includes real catalog products without changing UUID IDs", () => {
    const remoteProduct: CatalogProduct = {
      id: "132674e9-f310-4b26-9baa-35bac4b3a580",
      name: "Black Summer Dress",
      slug: "black-summer-dress",
      description: "Lightweight cotton dress",
      tags: ["summer"],
      base_price: 1200,
      sale_price: null,
      currency: "ZAR",
      average_rating: 0,
      total_reviews: 0,
      category_name: "Womenswear",
      category_slug: "womenswear",
      brand_name: "New Label",
      brand_slug: "new-label",
      seller_store_name: "New Label Store",
      seller_store_slug: "new-label-store",
      primary_image_url: "https://example.test/black-dress.jpg",
      in_stock: true,
      available_stock: 5,
      sizes: ["S", "M"],
      colors: [{ name: "Black", hex: "#000000" }],
      gender: "Women",
    };

    const results = mergeSearchProducts([], [remoteProduct], "black dress");

    expect(results[0]?.id).toBe(remoteProduct.id);
    expect(results[0]?.brand).toBe("New Label");
    expect(results[0]?.image).toBe(remoteProduct.primary_image_url);
  });
});
