import type { Product } from "@/lib/mock-data";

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
