import { describe, expect, it } from "vitest";
import { PRODUCTS } from "../../frontend/src/lib/mock-data";
import { searchLocalProducts } from "../../frontend/src/lib/catalog-search";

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
  ])("finds local products for %s", (query, expectedName) => {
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
