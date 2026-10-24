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

export const PRODUCTS: Product[] = [];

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
