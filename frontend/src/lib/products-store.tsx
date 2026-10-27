import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PRODUCTS, type Product } from "./mock-data";
import { sanitizeImageUrl } from "@shared/validation";
import fallbackImage from "@/assets/p1.jpg";
import { LEGACY_MOCK_PRODUCT_IDS, LEGACY_MOCK_NAMES } from "./clean-slate";
import {
  fetchRemoteProducts,
  insertRemoteProduct,
  updateRemoteProductStock,
} from "./supabase/service";

type ProductsContextType = {
  all: Product[];
  userProducts: Product[];
  byBrandOwner: (ownerId: string) => Product[];
  byBrandSlug: (slug: string) => Product[];
  addProduct: (p: Omit<Product, "id" | "createdAt" | "isNew"> & { ownerId: string }) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  removeProduct: (id: string) => void;
  removeProductsByBrand: (brandName: string, ownerId?: string) => void;
  decrementStock: (id: string, quantity: number) => void;
  incrementStock: (id: string, quantity: number) => void;
};

type StoredProduct = Product & { ownerId: string };

const ProductsContext = createContext<ProductsContextType | null>(null);
const KEY = "frashioncart.products";
const OVERRIDES_KEY = "frashioncart.stock_overrides";
const FALLBACK_IMAGE = fallbackImage;

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [userProducts, setUserProducts] = useState<StoredProduct[]>([]);
  const [stockOverrides, setStockOverrides] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const sanitized = parsed.filter(
            (p) =>
              p &&
              !LEGACY_MOCK_PRODUCT_IDS.has(String(p.id)) &&
              !LEGACY_MOCK_NAMES.has((p.name || "").toLowerCase()) &&
              !p.isSampleCurated
          );
          setUserProducts(sanitized);
          if (sanitized.length !== parsed.length) {
            localStorage.setItem(KEY, JSON.stringify(sanitized));
          }
        }
      }
    } catch {
      // Stored seller products are optional; continue with the catalog seed data.
    }
    try {
      const stored = localStorage.getItem(OVERRIDES_KEY);
      if (stored) setStockOverrides(JSON.parse(stored));
    } catch {
      // Stock overrides fallback
    }

    // Connect to Supabase when configured
    void fetchRemoteProducts().then((remote) => {
      if (remote && remote.length > 0) {
        const cleanRemote = remote.filter(
          (p) =>
            p &&
            !LEGACY_MOCK_PRODUCT_IDS.has(String(p.id)) &&
            !LEGACY_MOCK_NAMES.has((p.name || "").toLowerCase())
        );
        setUserProducts((prev) => {
          const map = new Map<string, StoredProduct>();
          for (const p of cleanRemote) {
            map.set(p.id, p as StoredProduct);
          }
          for (const p of prev) {
            if (!map.has(p.id)) map.set(p.id, p);
          }
          const merged = Array.from(map.values());
          try {
            localStorage.setItem(KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });
  }, []);

  const persist = (next: StoredProduct[]) => {
    setUserProducts(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // The current session can continue even when browser storage is unavailable.
    }
  };

  const addProduct: ProductsContextType["addProduct"] = (p) => {
    const safeImage = sanitizeImageUrl(p.image) || FALLBACK_IMAGE;
    const product: StoredProduct = {
      id: `up_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: p.name,
      brand: p.brand,
      brandSlug: p.brandSlug,
      price: p.price,
      category: p.category,
      categories: p.categories,
      gender: p.gender,
      sizes: p.sizes,
      colors: p.colors,
      stock: p.stock,
      description: p.description,
      discountPct: p.discountPct,
      rating: 4.5 + Math.random() * 0.5,
      isNew: true,
      createdAt: new Date().toISOString(),
      image: safeImage,
      images: p.images?.map(sanitizeImageUrl).filter(Boolean),
      ownerId: p.ownerId,
    };
    persist([product, ...userProducts]);
    void insertRemoteProduct(product);
    return product;
  };

  const updateProduct: ProductsContextType["updateProduct"] = (id, patch) => {
    const nextPatch: Partial<Product> = { ...patch };
    if (typeof patch.image === "string")
      nextPatch.image = sanitizeImageUrl(patch.image) || FALLBACK_IMAGE;
    persist(userProducts.map((p) => (p.id === id ? { ...p, ...nextPatch } : p)));
  };

  const removeProduct: ProductsContextType["removeProduct"] = (id) => {
    persist(userProducts.filter((p) => p.id !== id));
  };

  const removeProductsByBrand: ProductsContextType["removeProductsByBrand"] = (brandName, ownerId) => {
    const cleanBrand = brandName.trim().toLowerCase();
    const remaining = userProducts.filter((p) => {
      const matchBrand = p.brand && p.brand.trim().toLowerCase() === cleanBrand;
      const matchOwner = ownerId && p.ownerId === ownerId;
      return !matchBrand && !matchOwner;
    });
    persist(remaining);
  };

  const incrementStock: ProductsContextType["incrementStock"] = (id, quantity) => {
    const isUserProduct = userProducts.some((p) => p.id === id);
    if (isUserProduct) {
      const target = userProducts.find((p) => p.id === id);
      const nextStock = (target?.stock ?? 0) + quantity;
      persist(
        userProducts.map((p) =>
          p.id === id ? { ...p, stock: nextStock } : p,
        ),
      );
      void updateRemoteProductStock(id, nextStock);
    } else {
      setStockOverrides((prev) => {
        const currentStock = prev[id] ?? (PRODUCTS.find((p) => p.id === id)?.stock ?? 10);
        const next = { ...prev, [id]: currentStock + quantity };
        try {
          localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  const decrementStock: ProductsContextType["decrementStock"] = (id, quantity) => {
    const isUserProduct = userProducts.some((p) => p.id === id);
    if (isUserProduct) {
      const target = userProducts.find((p) => p.id === id);
      const nextStock = target ? Math.max(0, target.stock - quantity) : 0;
      persist(
        userProducts.map((p) =>
          p.id === id ? { ...p, stock: nextStock } : p,
        ),
      );
      void updateRemoteProductStock(id, nextStock);
    } else {
      setStockOverrides((prev) => {
        const currentStock = prev[id] ?? (PRODUCTS.find((p) => p.id === id)?.stock ?? 10);
        const next = { ...prev, [id]: Math.max(0, currentStock - quantity) };
        try {
          localStorage.setItem(OVERRIDES_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  const all: Product[] = useMemo(() => {
    const adjustedProducts = PRODUCTS.map((p) =>
      stockOverrides[p.id] !== undefined ? { ...p, stock: stockOverrides[p.id] } : p,
    );
    const merged = [...userProducts, ...adjustedProducts];
    return merged.slice().sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [userProducts, stockOverrides]);

  const byBrandOwner = (ownerId: string) => userProducts.filter((p) => p.ownerId === ownerId);
  const byBrandSlug = (slug: string) => all.filter((p) => p.brandSlug === slug);

  return (
    <ProductsContext.Provider
      value={{
        all,
        userProducts,
        byBrandOwner,
        byBrandSlug,
        addProduct,
        updateProduct,
        removeProduct,
        removeProductsByBrand,
        decrementStock,
        incrementStock,
      }}
    >
      {children}
    </ProductsContext.Provider>
  );
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error("useProducts must be used within ProductsProvider");
  return ctx;
}
