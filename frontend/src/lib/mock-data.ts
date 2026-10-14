import p1 from "@/assets/p1.jpg";
import p2 from "@/assets/p2.jpg";
import p4 from "@/assets/p4.jpg";
import p6 from "@/assets/p6.jpg";

export type Gender = "Men" | "Women" | "Unisex" | "Kids";

export type ProductColor = { name: string; hex: string };

export type Product = {
  id: string;
  name: string;
  brand: string;
  brandSlug: string;
  price: number; // ZAR
  salePriceOverride?: number;
  category: string;
  categories?: string[];
  gender: Gender;
  sizes: string[];
  colors: ProductColor[];
  tags?: string[];
  image: string;
  images?: string[];
  stock: number;
  isNew?: boolean;
  trending?: boolean;
  discountPct?: number;
  rating?: number;
  createdAt: string;
  description: string;
  isSampleCurated?: boolean;
};

export const CATEGORIES = ["Womenswear", "Menswear", "Footwear", "Sports Kits"] as const;

export function categoriesForProduct(product: Pick<Product, "category" | "categories">): string[] {
  return product.categories?.length ? product.categories : [product.category];
}

export const GENDERS: Gender[] = ["Men", "Women", "Unisex", "Kids"];

export const CLOTHING_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const SHOE_SIZES_UK = [
  "UK 3",
  "UK 4",
  "UK 5",
  "UK 6",
  "UK 7",
  "UK 8",
  "UK 9",
  "UK 10",
  "UK 11",
  "UK 12",
];
export const SHOE_SIZES_EU = [
  "EU 36",
  "EU 37",
  "EU 38",
  "EU 39",
  "EU 40",
  "EU 41",
  "EU 42",
  "EU 43",
  "EU 44",
  "EU 45",
];
export const ACCESSORY_SIZES = ["One size"];

export function sizePresetFor(category: string): string[] {
  if (category === "Footwear") return SHOE_SIZES_UK;
  return CLOTHING_SIZES;
}

const now = Date.now();
const iso = (daysAgo: number) => new Date(now - daysAgo * 86400000).toISOString();

const CREAM = { name: "Cream", hex: "#f2ead6" };
const BLACK = { name: "Black", hex: "#1a1614" };
const BONE = { name: "Bone", hex: "#e6dfd0" };

export const PRODUCTS: Product[] = [
  {
    id: "1",
    name: "Ivory Ribbed Cashmere Knit",
    brand: "Maison Noir",
    brandSlug: "maison-noir",
    price: 2890,
    category: "Womenswear",
    gender: "Women",
    sizes: ["XS", "S", "M", "L", "XL"],
    colors: [CREAM, BONE],
    image: p1,
    stock: 12,
    isNew: true,
    trending: true,
    rating: 4.8,
    createdAt: iso(2),
    isSampleCurated: true,
    description:
      "A weightless ribbed cashmere sweater cut for an oversized silhouette. Woven in a small mill outside Cape Town.",
  },
  {
    id: "2",
    name: "The Black Wool Suit",
    brand: "Maison Noir",
    brandSlug: "maison-noir",
    price: 8450,
    category: "Menswear",
    gender: "Men",
    sizes: ["S", "M", "L", "XL", "XXL"],
    colors: [BLACK],
    image: p2,
    stock: 6,
    rating: 4.9,
    createdAt: iso(6),
    isSampleCurated: true,
    description:
      "Two-piece single-breasted wool suit. Half-canvas construction, unstructured shoulder.",
  },
  {
    id: "4",
    name: "Pleated Silk Midi Skirt",
    brand: "Isilo Atelier",
    brandSlug: "isilo-atelier",
    price: 3150,
    category: "Womenswear",
    gender: "Women",
    sizes: ["XS", "S", "M", "L"],
    colors: [BONE, BLACK],
    image: p4,
    stock: 15,
    rating: 4.6,
    createdAt: iso(9),
    isSampleCurated: true,
    description: "Fine hand-pleated silk crepe in bone. Grosgrain waistband.",
  },
  {
    id: "6",
    name: "Court Sneakers, Cream",
    brand: "North / South",
    brandSlug: "north-south",
    price: 2450,
    category: "Footwear",
    gender: "Unisex",
    sizes: ["UK 5", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"],
    colors: [CREAM, BLACK],
    image: p6,
    stock: 20,
    trending: true,
    discountPct: 10,
    rating: 4.7,
    createdAt: iso(12),
    isSampleCurated: true,
    description: "Low-profile court sneaker in cream nappa leather. Rubber cup sole.",
  },
];

export const featured = () =>
  [...PRODUCTS].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 6);
export const trending = () => PRODUCTS.filter((p) => p.trending).slice(0, 4);
export const newArrivals = () =>
  [...PRODUCTS]
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    .filter((p) => p.isNew)
    .slice(0, 8);

export function priceAfterDiscount(p: Product): number {
  if (p.salePriceOverride !== undefined) return p.salePriceOverride;
  if (!p.discountPct) return p.price;
  return Math.round(p.price * (1 - p.discountPct / 100));
}

export const formatZAR = (n: number) =>
  new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    maximumFractionDigits: 0,
  }).format(n);
