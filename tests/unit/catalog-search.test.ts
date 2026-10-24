import { describe, expect, it } from "vitest";
import { type Product } from "../../frontend/src/lib/mock-data";
import { searchLocalProducts } from "../../frontend/src/lib/catalog-search";

const TEST_PRODUCTS: Product[] = [
  {
    id: "test-1",
    name: "Ivory Ribbed Cashmere Knit",
    brand: "Maison Noir",
    brandSlug: "maison-noir",
    price: 2890,
    category: "Womenswear",
    gender: "Women",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [{ name: "Cream", hex: "#f2ead6" }],
    image: "/images/test1.jpg",
    stock: 12,
    createdAt: new Date().toISOString(),
    description: "Ribbed cashmere knit",
  },
  {
    id: "test-2",
    name: "The Black Wool Suit",
    brand: "Maison Noir",
    brandSlug: "maison-noir",
    price: 8450,
    category: "Menswear",
    gender: "Men",
    sizes: ["S", "M", "L", "XL"],
    colors: [{ name: "Black", hex: "#1a1614" }],
    image: "/images/test2.jpg",
    stock: 6,
    createdAt: new Date().toISOString(),
    description: "Wool suit",
  },
  {
    id: "test-3",
    name: "Pleated Silk Midi Skirt",
    brand: "Isilo Atelier",
    brandSlug: "isilo-atelier",
    price: 3150,
    category: "Womenswear",
    gender: "Women",
    sizes: ["XS", "S", "M"],
    colors: [{ name: "Bone", hex: "#e6dfd0" }],
    image: "/images/test3.jpg",
    stock: 15,
    createdAt: new Date().toISOString(),
    description: "Silk skirt",
  },
  {
    id: "test-4",
    name: "Court Sneakers, Cream",
    brand: "North / South",
    brandSlug: "north-south",
    price: 2450,
    category: "Footwear",
    gender: "Unisex",
    sizes: ["UK 7", "UK 8", "UK 9"],
    colors: [{ name: "Cream", hex: "#f2ead6" }],
    image: "/images/test4.jpg",
    stock: 20,
    createdAt: new Date().toISOString(),
    description: "Court sneakers",
  },
];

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
    expect(searchLocalProducts(TEST_PRODUCTS, query)[0]?.name).toBe(expectedName);
  });

  it("matches every visible product for a brand query", () => {
    const results = searchLocalProducts(TEST_PRODUCTS, "Maison Noir");

    expect(results.length).toBeGreaterThan(0);
    expect(results.every((product) => product.brand === "Maison Noir")).toBe(true);
  });

  it("ignores repeated whitespace, matches partial words, and ranks product names first", () => {
    const results = searchLocalProducts(TEST_PRODUCTS, "  black   su ");

    expect(results[0]?.name).toBe("The Black Wool Suit");
    expect(searchLocalProducts(TEST_PRODUCTS, "cashm")[0]?.name).toBe("Ivory Ribbed Cashmere Knit");
  });

  it("returns no products for terms that do not all match", () => {
    expect(searchLocalProducts(TEST_PRODUCTS, "black summer dress")).toEqual([]);
  });
});
