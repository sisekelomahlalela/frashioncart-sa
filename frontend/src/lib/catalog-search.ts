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

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\bwomenswear\b/g, "women")
    .replace(/\bmenswear\b/g, "men")
    .trim();
}

function matchesSearchTerm(field: string, term: string): boolean {
  return field
    .split(/\s+/)
    .some(
      (word) => word === term || word.startsWith(term) || (term.length >= 4 && word.includes(term)),
    );
}

function productSearchScore(product: Product, query: string): number | null {
  const normalizedQuery = normalizeSearchText(query);
  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return null;

  const name = normalizeSearchText(product.name);
  const brand = normalizeSearchText(product.brand);
  const category = normalizeSearchText([product.category, ...(product.categories ?? [])].join(" "));
  const gender = normalizeSearchText(product.gender);
  const description = normalizeSearchText(product.description);
  const colorAndTagText = normalizeSearchText(
    [...product.colors.map((color) => color.name), ...(product.tags ?? [])].join(" "),
  );
  const fields = [name, brand, `${category} ${gender}`, description, colorAndTagText];
  let score = 0;

  for (const term of terms) {
    const priority = fields.findIndex((field) => matchesSearchTerm(field, term));
    if (priority === -1) return null;
    score += [1000, 800, 600, 400, 200][priority];
  }

  if (name === normalizedQuery) score += 500;
  else if (name.includes(normalizedQuery)) score += 250;
  else if (brand === normalizedQuery) score += 200;

  return score;
}

export function searchLocalProducts(products: Product[], query: string): Product[] {
  return products
    .map((product, index) => ({ product, index, score: productSearchScore(product, query) }))
    .filter(
      (result): result is { product: Product; index: number; score: number } =>
        result.score !== null,
    )
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ product }) => product);
}

export function mergeSearchProducts(
  localProducts: Product[],
  catalogProducts: CatalogProduct[],
  query: string,
): Product[] {
  const productsById = new Map<string, Product>();
  for (const product of localProducts) productsById.set(product.id, product);
  for (const catalogProduct of catalogProducts) {
    if (!productsById.has(catalogProduct.id)) {
      productsById.set(catalogProduct.id, catalogProductToProduct(catalogProduct));
    }
  }
  return searchLocalProducts([...productsById.values()], query);
}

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
