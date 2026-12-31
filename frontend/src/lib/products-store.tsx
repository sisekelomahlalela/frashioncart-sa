import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { PRODUCTS, type Product } from "./mock-data";
import { sanitizeImageUrl } from "@shared/validation";
import fallbackImage from "@/assets/p1.jpg";
import { LEGACY_MOCK_PRODUCT_IDS, LEGACY_MOCK_NAMES } from "./clean-slate";
import { slugify } from "./brands";
import {
  fetchRemoteProducts,
  insertRemoteProduct,
  updateRemoteProduct,
  updateRemoteProductStock,
  deleteRemoteProduct,
  deleteRemoteProductsByBrand,
} from "./supabase/service";
import { getAuthHeaders, getRegisteredAccounts } from "./auth-store";

type ProductsContextType = {
  all: Product[];
  allUnfiltered: Product[];
  userProducts: Product[];
  byBrandOwner: (ownerId: string, brandName?: string) => Product[];
  byBrandSlug: (slug: string) => Product[];
  addProduct: (p: Omit<Product, "id" | "createdAt" | "isNew"> & { ownerId: string }) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  removeProduct: (id: string) => Promise<void> | void;
  removeProductsByBrand: (brandName: string, ownerId?: string) => Promise<void> | void;
  decrementStock: (id: string, quantity: number) => void;
  incrementStock: (id: string, quantity: number) => void;
  isProductAvailable: (product: Product) => boolean;
};

type StoredProduct = Product & { ownerId: string };

const ProductsContext = createContext<ProductsContextType | null>(null);
const KEY = "frashioncart.products";
const DELETED_KEY = "frashioncart.deleted_products";
const OVERRIDES_KEY = "frashioncart.stock_overrides";
const FALLBACK_IMAGE = fallbackImage;

function getDeletedProductIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map(String));
      }
    }
  } catch {}
  return new Set();
}

function addDeletedProductId(id: string) {
  try {
    const set = getDeletedProductIds();
    set.add(String(id));
    localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function addDeletedProductIds(ids: string[]) {
  try {
    const set = getDeletedProductIds();
    for (const id of ids) {
      if (id) set.add(String(id));
    }
    localStorage.setItem(DELETED_KEY, JSON.stringify(Array.from(set)));
  } catch {}
}

function cleanupCartAndWishlist(deletedIds: string[]) {
  const delSet = new Set(deletedIds.map(String));
  try {
    const rawCart = localStorage.getItem("frashioncart.cart");
    if (rawCart) {
      const cart = JSON.parse(rawCart);
      if (Array.isArray(cart)) {
        const nextCart = cart.filter((item: any) => !delSet.has(String(item.productId)));
        localStorage.setItem("frashioncart.cart", JSON.stringify(nextCart));
      }
    }
  } catch {}
  try {
    const rawSaved = localStorage.getItem("frashioncart.saved");
    if (rawSaved) {
      const saved = JSON.parse(rawSaved);
      if (Array.isArray(saved)) {
        const nextSaved = saved.filter((item: any) => !delSet.has(String(item.productId)));
        localStorage.setItem("frashioncart.saved", JSON.stringify(nextSaved));
      }
    }
  } catch {}
  try {
    const rawWish = localStorage.getItem("frashioncart.wishlist");
    if (rawWish) {
      const wish = JSON.parse(rawWish);
      if (Array.isArray(wish)) {
        const nextWish = wish.filter((wid: any) => !delSet.has(String(wid)));
        localStorage.setItem("frashioncart.wishlist", JSON.stringify(nextWish));
      }
    }
  } catch {}
}

export function ProductsProvider({ children }: { children: ReactNode }) {
  const [userProducts, setUserProducts] = useState<StoredProduct[]>([]);
  const [stockOverrides, setStockOverrides] = useState<Record<string, number>>({});
  const [governanceRevision, setGovernanceRevision] = useState(0);

  useEffect(() => {
    const deletedSet = getDeletedProductIds();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const sanitized = parsed.filter(
            (p) =>
              p &&
              !deletedSet.has(String(p.id)) &&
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

    // Connect to backend API and Supabase when configured
    void fetch("/api/products", { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as { products?: StoredProduct[] };
        const remote = data.products;
        if (!remote || remote.length === 0) return;
        const currentDeleted = getDeletedProductIds();
        const cleanRemote = remote.filter(
          (p) =>
            p &&
            !currentDeleted.has(String(p.id)) &&
            !LEGACY_MOCK_PRODUCT_IDS.has(String(p.id)) &&
            !LEGACY_MOCK_NAMES.has((p.name || "").toLowerCase()),
        );
        if (cleanRemote.length === 0) return;
        setUserProducts((prev) => {
          const map = new Map<string, StoredProduct>();
          for (const p of cleanRemote) {
            map.set(p.id, p);
          }
          for (const p of prev) {
            if (!currentDeleted.has(String(p.id)) && !map.has(p.id)) {
              map.set(p.id, p);
            }
          }
          const merged = Array.from(map.values()).filter(
            (p) => !currentDeleted.has(String(p.id)),
          );
          try {
            localStorage.setItem(KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      })
      .catch(() => undefined);

    void fetchRemoteProducts().then((remote) => {
      if (remote && remote.length > 0) {
        const currentDeleted = getDeletedProductIds();
        const cleanRemote = remote.filter(
          (p) =>
            p &&
            !currentDeleted.has(String(p.id)) &&
            !LEGACY_MOCK_PRODUCT_IDS.has(String(p.id)) &&
            !LEGACY_MOCK_NAMES.has((p.name || "").toLowerCase())
        );
        setUserProducts((prev) => {
          const map = new Map<string, StoredProduct>();
          for (const p of cleanRemote) {
            map.set(p.id, p as StoredProduct);
          }
          for (const p of prev) {
            if (!currentDeleted.has(String(p.id)) && !map.has(p.id)) {
              map.set(p.id, p);
            }
          }
          const merged = Array.from(map.values()).filter(
            (p) => !currentDeleted.has(String(p.id))
          );
          try {
            localStorage.setItem(KEY, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });
    const handleGovernanceSync = () => setGovernanceRevision((v) => v + 1);
    const handleStorefrontDeleted = (ev: Event) => {
      const detail = (ev as CustomEvent<{ userId?: string; targetId?: string }>).detail;
      if (detail?.userId || detail?.targetId) {
        setUserProducts((prev) => {
          const next = prev.filter(
            (p) => p.ownerId !== detail.userId && p.ownerId !== detail.targetId,
          );
          try {
            localStorage.setItem(KEY, JSON.stringify(next));
          } catch {}
          return next;
        });
      }
      setGovernanceRevision((v) => v + 1);
    };
    window.addEventListener("storage", handleGovernanceSync);
    window.addEventListener("frashioncart.governance-updated", handleGovernanceSync);
    window.addEventListener("frashioncart.storefront-deleted", handleStorefrontDeleted);
    return () => {
      window.removeEventListener("storage", handleGovernanceSync);
      window.removeEventListener("frashioncart.governance-updated", handleGovernanceSync);
      window.removeEventListener("frashioncart.storefront-deleted", handleStorefrontDeleted);
    };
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
    void fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify(product),
    }).catch(() => undefined);
    return product;
  };

  const updateProduct: ProductsContextType["updateProduct"] = (id, patch) => {
    const nextPatch: Partial<Product> = { ...patch };
    if (typeof patch.image === "string")
      nextPatch.image = sanitizeImageUrl(patch.image) || FALLBACK_IMAGE;
    persist(userProducts.map((p) => (p.id === id ? { ...p, ...nextPatch } : p)));
    void updateRemoteProduct(id, nextPatch);
    void fetch(`/api/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify(nextPatch),
    }).catch(() => undefined);
  };

  const removeProduct: ProductsContextType["removeProduct"] = async (id: string) => {
    const strId = String(id);
    addDeletedProductId(strId);
    cleanupCartAndWishlist([strId]);

    const next = userProducts.filter((p) => String(p.id) !== strId);
    persist(next);

    setStockOverrides((prev) => {
      if (!(strId in prev)) return prev;
      const copy = { ...prev };
      delete copy[strId];
      try {
        localStorage.setItem(OVERRIDES_KEY, JSON.stringify(copy));
      } catch {}
      return copy;
    });

    // Remote deletion from Supabase
    try {
      await deleteRemoteProduct(strId);
    } catch (err) {
      console.warn("[Products] Remote deletion error:", err);
    }

    try {
      window.dispatchEvent(new CustomEvent("frashioncart.product-deleted", { detail: { id: strId } }));
      window.dispatchEvent(new Event("storage"));
    } catch {}
  };

  const removeProductsByBrand: ProductsContextType["removeProductsByBrand"] = async (brandName: string, ownerId?: string) => {
    const cleanBrand = brandName.trim().toLowerCase();
    const toRemoveIds: string[] = [];
    const remaining = userProducts.filter((p) => {
      const matchBrand = p.brand && p.brand.trim().toLowerCase() === cleanBrand;
      const matchOwner = ownerId && p.ownerId === ownerId;
      if (matchBrand || matchOwner) {
        toRemoveIds.push(String(p.id));
        return false;
      }
      return true;
    });

    if (toRemoveIds.length > 0) {
      addDeletedProductIds(toRemoveIds);
      cleanupCartAndWishlist(toRemoveIds);
    }
    persist(remaining);

    try {
      await deleteRemoteProductsByBrand(brandName, ownerId);
    } catch (err) {
      console.warn("[Products] Remote deletion by brand error:", err);
    }

    try {
      window.dispatchEvent(
        new CustomEvent("frashioncart.products-bulk-deleted", {
          detail: { brandName, ownerId, ids: toRemoveIds },
        })
      );
      window.dispatchEvent(new Event("storage"));
    } catch {}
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

  const isProductAvailable = (product: Product): boolean => {
    try {
      const rawMod = localStorage.getItem("frashioncart.admin.product_moderation");
      if (rawMod) {
        const modMap = JSON.parse(rawMod) as Record<string, { status?: string }>;
        const mod = modMap[product.id];
        if (mod && mod.status && mod.status !== "published") {
          return false;
        }
      }
      const ownerId = (product as Product & { ownerId?: string }).ownerId;
      const accounts = getRegisteredAccounts();
      const seller = accounts.find(
        (acc) =>
          (ownerId && acc.id === ownerId) ||
          (product.brand && acc.brandName?.toLowerCase() === product.brand.toLowerCase()),
      );
      if (
        seller &&
        (!seller.isActive || seller.sellerStatus === "suspended" || seller.brandStatus === "suspended" || seller.sellerStatus === "rejected")
      ) {
        return false;
      }
    } catch {}
    return true;
  };

  const allUnfiltered: Product[] = useMemo(() => {
    const deleted = getDeletedProductIds();
    const adjustedProducts = PRODUCTS.map((p) =>
      stockOverrides[p.id] !== undefined ? { ...p, stock: stockOverrides[p.id] } : p,
    );
    const merged = [...userProducts, ...adjustedProducts].filter(
      (p) =>
        p &&
        !deleted.has(String(p.id)) &&
        !LEGACY_MOCK_PRODUCT_IDS.has(String(p.id)) &&
        !LEGACY_MOCK_NAMES.has((p.name || "").toLowerCase()) &&
        !p.isSampleCurated
    );
    return merged.slice().sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [userProducts, stockOverrides, governanceRevision]);

  const all: Product[] = useMemo(
    () => allUnfiltered.filter((p) => isProductAvailable(p)),
    [allUnfiltered, governanceRevision],
  );

  const byBrandOwner = (ownerId: string, brandName?: string) => {
    const deleted = getDeletedProductIds();
    const cleanBrand = brandName?.trim().toLowerCase();
    return userProducts.filter((p) => {
      if (deleted.has(String(p.id))) return false;
      if (p.ownerId === ownerId) return true;
      if (cleanBrand && p.brand && p.brand.trim().toLowerCase() === cleanBrand) return true;
      return false;
    });
  };

  const byBrandSlug = (slug: string) => {
    const deleted = getDeletedProductIds();
    const normSlug = slug.trim().toLowerCase();
    return all.filter((p) => {
      if (deleted.has(String(p.id))) return false;
      if (p.brandSlug && p.brandSlug.toLowerCase() === normSlug) return true;
      if (p.brand && slugify(p.brand) === normSlug) return true;
      if (p.brand && p.brand.toLowerCase() === normSlug) return true;
      return false;
    });
  };

  return (
    <ProductsContext.Provider
      value={{
        all,
        allUnfiltered,
        userProducts,
        byBrandOwner,
        byBrandSlug,
        addProduct,
        updateProduct,
        removeProduct,
        removeProductsByBrand,
        decrementStock,
        incrementStock,
        isProductAvailable,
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

export function useOptionalProducts() {
  return useContext(ProductsContext);
}
