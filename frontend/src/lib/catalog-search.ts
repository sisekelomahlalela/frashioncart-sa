import type { Gender, Product } from "@/lib/mock-data";

export type CatalogColor = { name: string; hex: string };

export type CatalogProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  tags: string[];
  base_price: number;
  sale_price: number | null;
  currency: string;
  average_rating: number;
  total_reviews: number;
  category_name: string;
  category_slug: string;
  brand_name: string | null;
  brand_slug: string | null;
  seller_store_name: string;
  seller_store_slug: string;
  primary_image_url: string | null;
  in_stock: boolean;
  available_stock: number;
  sizes: string[];
  colors: CatalogColor[];
  gender: string;
};

export type CatalogBrand = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
};

export function catalogProductToProduct(product: CatalogProduct): Product {
  const normalizedGender: Gender = ["Women", "Men", "Kids", "Unisex"].includes(product.gender)
    ? (product.gender as Gender)
    : "Unisex";
  const discountPct =
    product.sale_price !== null && product.base_price > 0
      ? Math.round((1 - product.sale_price / product.base_price) * 100)
      : 0;
  return {
    id: product.id,
    name: product.name,
    brand: product.brand_name || product.seller_store_name,
    brandSlug: product.seller_store_slug,
    price: product.base_price,
    salePriceOverride: product.sale_price ?? undefined,
    category: product.category_name,
    categories: [product.category_name],
    gender: normalizedGender,
    sizes: product.sizes,
    colors: product.colors,
    image: product.primary_image_url ?? "",
    stock: product.available_stock,
    discountPct: discountPct || undefined,
    rating: product.average_rating,
    createdAt: "",
    description: product.description ?? "",
  };
}

export async function searchCatalog(query: string, signal?: AbortSignal) {
  const response = await fetch(`/api/catalog/search?q=${encodeURIComponent(query)}`, { signal });
  const result = (await response.json()) as {
    products?: CatalogProduct[];
    brands?: CatalogBrand[];
    error?: string;
  };
  if (!response.ok) throw new Error(result.error || "Search is temporarily unavailable.");
  return { products: result.products ?? [], brands: result.brands ?? [] };
}

export async function getCatalogProduct(id: string, signal?: AbortSignal) {
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(id)}`, { signal });
  const result = (await response.json()) as { product?: CatalogProduct; error?: string };
  if (!response.ok || !result.product) {
    throw new Error(result.error || "This product is no longer available.");
  }
  return result.product;
}
