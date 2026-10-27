/**
 * FRASHIONCART S.A. — CLEAN SLATE DATA RESET UTILITY
 *
 * Performs a comprehensive client-side purge of all local development,
 * testing, debugging, and demonstration records from localStorage and IndexedDB,
 * restoring the application to an authentic fresh-installation state.
 */

export const STORAGE_KEYS_TO_RESET = [
  "frashioncart.products",
  "frashioncart.stock_overrides",
  "frashioncart.orders",
  "frashioncart.local.user",
  "frashioncart.local.seller-applications",
  "frashioncart.local.reviews",
  "frashioncart.admin.returns",
  "frashioncart.admin.tickets",
  "frashioncart.admin.payouts",
  "frashioncart.admin.product_moderation",
  "frashioncart.admin.sent_emails",
  "frashioncart.cart",
  "frashioncart.wishlist",
  "frashioncart.saved",
  "frashioncart.deleted_products",
  "frashioncart.feedback",
] as const;

export const CLEAN_SLATE_VERSION_KEY = "frashioncart.clean_slate_2026_10_24_v1";

export const LEGACY_MOCK_PRODUCT_IDS = new Set([
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "p1",
  "p2",
  "p3",
  "p4",
  "p5",
  "p6",
]);

export const LEGACY_MOCK_NAMES = new Set([
  "ivory ribbed cashmere knit",
  "the black wool suit",
  "pleated silk midi skirt",
  "court sneakers, cream",
  "minimal leather court sneaker",
  "sculptural ochre tote",
  "handcrafted chelsea boots",
  "structured silk blazer",
]);

export async function clearLocalIndexedDBFiles(): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open("frashioncart-local-files", 1);
      request.onerror = () => resolve();
      request.onsuccess = () => {
        try {
          const db = request.result;
          if (db.objectStoreNames.contains("seller-documents")) {
            const tx = db.transaction("seller-documents", "readwrite");
            tx.objectStore("seller-documents").clear();
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              resolve();
            };
          } else {
            db.close();
            resolve();
          }
        } catch {
          resolve();
        }
      };
    } catch {
      resolve();
    }
  });
}

const OFFICIAL_ADMIN_ACCOUNTS = [
  {
    id: "admin-root",
    email: "support@frashioncart.co.za",
    emailVerified: true,
    role: "super_admin",
    firstName: "Chief Operations",
    lastName: "Executive",
    fullName: "Chief Operations Executive",
    phone: "+27 11 000 0000",
    avatarUrl: null,
    isActive: true,
    sellerProfileId: null,
    sellerStatus: null,
    brandStatus: null,
    storeName: null,
    brandPublicId: null,
    sellerApplicationId: null,
    sellerApplicationStatus: null,
    sellerApplicationNumber: null,
    sellerApplicationActionReason: null,
    sellerApplicationRejectionReason: null,
    brandId: null,
    brandName: null,
    brandLocation: null,
    brandTagline: null,
    pendingSellerOnboarding: false,
    addresses: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    password: "FrashionCart@2026",
  },
  {
    id: "admin-finance",
    email: "finance@frashioncart.co.za",
    emailVerified: true,
    role: "admin",
    firstName: "Marketplace Settlement",
    lastName: "Officer",
    fullName: "Marketplace Settlement Officer",
    phone: "+27 11 000 0001",
    avatarUrl: null,
    isActive: true,
    sellerProfileId: null,
    sellerStatus: null,
    brandStatus: null,
    storeName: null,
    brandPublicId: null,
    sellerApplicationId: null,
    sellerApplicationStatus: null,
    sellerApplicationNumber: null,
    sellerApplicationActionReason: null,
    sellerApplicationRejectionReason: null,
    brandId: null,
    brandName: null,
    brandLocation: null,
    brandTagline: null,
    pendingSellerOnboarding: false,
    addresses: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    password: "Finance@2026",
  },
];

const OFFICIAL_STAFF_MEMBERS = [
  {
    id: "staff-super-admin",
    fullName: "Chief Operations Executive",
    email: "support@frashioncart.co.za",
    role: "super_admin",
    department: "Executive & Governance",
    status: "active",
    permissions: ["all", "super_admin", "finance", "moderation", "support"],
    lastActive: new Date().toISOString(),
    createdAt: "2026-01-15T08:00:00.000Z",
  },
  {
    id: "staff-finance",
    fullName: "Marketplace Settlement Officer",
    email: "finance@frashioncart.co.za",
    role: "admin",
    department: "Finance & Settlements",
    status: "active",
    permissions: ["finance_view", "payout_process", "refund_approval", "cod_reconciliation"],
    lastActive: new Date().toISOString(),
    createdAt: "2026-03-15T08:00:00.000Z",
  },
];

/**
 * Automatically executed on application boot in browsers.
 * If the clean-slate migration has not yet executed for this browser session,
 * it immediately purges all legacy demonstration and development artifacts.
 */
export function autoExecuteCleanSlateMigration(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const migrated = localStorage.getItem(CLEAN_SLATE_VERSION_KEY);
    if (!migrated) {
      for (const key of STORAGE_KEYS_TO_RESET) {
        localStorage.removeItem(key);
      }
      try {
        sessionStorage.removeItem("frashioncart.auth.seller-intent");
      } catch {}

      localStorage.setItem("frashioncart.accounts", JSON.stringify(OFFICIAL_ADMIN_ACCOUNTS));
      localStorage.setItem("frashioncart.admin.staff", JSON.stringify(OFFICIAL_STAFF_MEMBERS));
      localStorage.setItem("frashioncart.admin.returns", JSON.stringify([]));
      localStorage.setItem("frashioncart.admin.tickets", JSON.stringify([]));
      localStorage.setItem("frashioncart.admin.payouts", JSON.stringify([]));
      localStorage.setItem("frashioncart.products", JSON.stringify([]));
      localStorage.setItem("frashioncart.orders", JSON.stringify([]));
      localStorage.setItem("frashioncart.local.seller-applications", JSON.stringify([]));

      void clearLocalIndexedDBFiles();
      localStorage.setItem(CLEAN_SLATE_VERSION_KEY, "true");
      return true;
    }
  } catch (err) {
    console.error("[CleanSlate] Auto migration error:", err);
  }
  return false;
}

export async function performCleanSlateReset(): Promise<{
  success: boolean;
  clearedKeys: string[];
  preservedKeys: string[];
}> {
  const cleared: string[] = [];
  const preserved: string[] = [
    "frashioncart.accounts",
    "frashioncart.admin.staff",
    "frashioncart.admin.categories",
    "frashioncart.admin.settings",
  ];

  if (typeof window !== "undefined") {
    // 1. Clear application data keys
    for (const key of STORAGE_KEYS_TO_RESET) {
      localStorage.removeItem(key);
      cleared.push(key);
    }

    // 2. Clear session storage artifacts
    try {
      sessionStorage.removeItem("frashioncart.auth.seller-intent");
    } catch {}

    // 3. Reset accounts & staff to only the essential official system administrators
    try {
      localStorage.setItem("frashioncart.accounts", JSON.stringify(OFFICIAL_ADMIN_ACCOUNTS));
      localStorage.setItem("frashioncart.admin.staff", JSON.stringify(OFFICIAL_STAFF_MEMBERS));
      localStorage.setItem("frashioncart.admin.returns", JSON.stringify([]));
      localStorage.setItem("frashioncart.admin.tickets", JSON.stringify([]));
      localStorage.setItem("frashioncart.admin.payouts", JSON.stringify([]));
      localStorage.setItem("frashioncart.products", JSON.stringify([]));
      localStorage.setItem("frashioncart.orders", JSON.stringify([]));
      localStorage.setItem("frashioncart.local.seller-applications", JSON.stringify([]));
      localStorage.setItem(CLEAN_SLATE_VERSION_KEY, "true");
    } catch {}

    // 4. Reset audit trail to clean initialization record
    try {
      const cleanAudit = [
        {
          id: `aud-init-${Date.now().toString(36)}`,
          timestamp: new Date().toISOString(),
          actorId: "staff-super-admin",
          actorEmail: "support@frashioncart.co.za",
          actorName: "Chief Operations Executive",
          actorRole: "super_admin",
          category: "auth",
          action: "APPLICATION_DATA_RESET_CLEAN_SLATE",
          details:
            "Complete application data reset executed. Database and storage systems restored to fresh-installation state.",
        },
      ];
      localStorage.setItem("frashioncart.admin.audit_logs", JSON.stringify(cleanAudit));
    } catch {}

    // 5. Purge IndexedDB document store
    await clearLocalIndexedDBFiles();

    // 6. Broadcast storage event to synchronize all stores and windows
    try {
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new CustomEvent("frashioncart.clean-slate-completed"));
    } catch {}
  }

  return { success: true, clearedKeys: cleared, preservedKeys: preserved };
}
