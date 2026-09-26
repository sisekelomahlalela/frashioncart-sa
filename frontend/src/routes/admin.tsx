import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { categoriesForProduct, formatZAR } from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { useOrders } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { RequireRole } from "@/components/require-role";
import {
  LayoutGrid,
  Users,
  Package,
  TrendingUp,
  LogOut,
  Check,
  X,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";
import { Wordmark } from "@/components/wordmark";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["admin"]}>
      <AdminDashboard />
    </RequireRole>
  ),
});

type Tab = "overview" | "sellers" | "products" | "customers" | "revenue";

type SellerApplication = {
  id: string;
  name: string;
  email: string;
  location: string;
  category: string;
  appliedAt: string;
  status: "pending" | "approved" | "rejected";
  brandPublicId: string;
};

const INITIAL_SELLERS: SellerApplication[] = [
  {
    id: "app_1",
    name: "Nyeleti Studio",
    email: "contact@nyeletistudio.co.za",
    location: "Johannesburg",
    category: "Womenswear",
    appliedAt: "Today",
    status: "approved",
    brandPublicId: "FC-BR-891A2B",
  },
  {
    id: "app_2",
    name: "Karoo Boot Co.",
    email: "info@karooboot.co.za",
    location: "Graaff-Reinet",
    category: "Footwear & Leather",
    appliedAt: "Yesterday",
    status: "approved",
    brandPublicId: "FC-BR-772C4D",
  },
  {
    id: "app_3",
    name: "Fynn & Sons",
    email: "orders@fynnsons.co.za",
    location: "Cape Town",
    category: "Menswear",
    appliedAt: "2 days ago",
    status: "approved",
    brandPublicId: "FC-BR-663E5F",
  },
  {
    id: "app_4",
    name: "Mzansi Knitwear",
    email: "hello@mzansiknit.co.za",
    location: "Durban",
    category: "Knitwear & Textiles",
    appliedAt: "Just now",
    status: "pending",
    brandPublicId: "FC-BR-554F6A",
  },
  {
    id: "app_5",
    name: "Baobab Atelier",
    email: "studio@baobab.co.za",
    location: "Pretoria",
    category: "Accessories",
    appliedAt: "3 hours ago",
    status: "pending",
    brandPublicId: "FC-BR-443B89",
  },
];

function AdminDashboard() {
  const { logout } = useAuth();
  const { all: products, removeProduct, updateProduct } = useProducts();
  const { orders, getAdminMetrics } = useOrders();
  const [tab, setTab] = useState<Tab>("overview");
  const [sellers, setSellers] = useState<SellerApplication[]>(INITIAL_SELLERS);
  const [actionMsg, setActionMsg] = useState("");

  const metrics = getAdminMetrics();
  const pendingSellers = sellers.filter((s) => s.status === "pending");
  const approvedSellers = sellers.filter((s) => s.status === "approved");

  const handleSellerStatus = async (id: string, nextStatus: "approved" | "rejected") => {
    setSellers((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
    const target = sellers.find((s) => s.id === id);

    if (isSupabaseConfigured && target) {
      try {
        const supabase = getSupabaseClient();
        void supabase
          .from("seller_profiles")
          .update({ status: nextStatus })
          .eq("store_name", target.name);
      } catch (e) {
        console.warn("Supabase admin seller update warning:", e);
      }
    }

    setActionMsg(`Brand ${target?.name || ""} marked as ${nextStatus}.`);
    setTimeout(() => setActionMsg(""), 3000);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="grid md:grid-cols-[240px_1fr]">
        <aside className="border-r border-border p-6 md:min-h-screen">
          <Link to="/" className="block mb-4">
            <Wordmark size="sm" />
          </Link>
          <div className="eyebrow mb-8 text-emerald-600">Admin Control Center</div>

          <nav className="space-y-1 text-sm">
            {(
              [
                ["overview", LayoutGrid, "Overview"],
                ["sellers", Users, `Sellers (${pendingSellers.length})`],
                ["products", Package, `Catalogue (${products.length})`],
                ["customers", Users, "Customers"],
                ["revenue", TrendingUp, "Revenue"],
              ] as const
            ).map(([key, Icon, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-left ${tab === key ? "bg-foreground text-background" : "hover:bg-secondary"}`}
              >
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </nav>
          <button
            onClick={() => logout()}
            className="mt-10 flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </aside>

        <main className="p-8 md:p-12">
          {actionMsg && (
            <div className="mb-6 border border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 p-4 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> {actionMsg}
            </div>
          )}

          {tab === "overview" && (
            <>
              <div className="eyebrow mb-3">Platform Performance</div>
              <h1 className="font-display text-5xl mb-10">Marketplace Overview</h1>

              <div className="grid gap-4 md:grid-cols-4 mb-12">
                <MetricCard
                  l="Gross Merchandise Volume"
                  v={formatZAR(metrics.gmv)}
                  sub={`From ${metrics.totalOrders} total orders`}
                />
                <MetricCard
                  l="Platform Revenue"
                  v={formatZAR(metrics.platformRevenue)}
                  sub="10% Marketplace Commission"
                  highlight
                />
                <MetricCard
                  l="Active Brands"
                  v={String(approvedSellers.length)}
                  sub={`${pendingSellers.length} pending review`}
                />
                <MetricCard
                  l="Listed Catalogue"
                  v={String(products.length)}
                  sub="Live marketplace products"
                />
              </div>

              <div className="grid gap-8 md:grid-cols-2">
                <div className="border border-border bg-card">
                  <div className="flex items-center justify-between border-b border-border px-6 py-4">
                    <div className="eyebrow">Pending Applications ({pendingSellers.length})</div>
                    <button
                      onClick={() => setTab("sellers")}
                      className="text-[11px] uppercase tracking-widest underline"
                    >
                      Review All
                    </button>
                  </div>
                  {pendingSellers.length === 0 ? (
                    <div className="p-6 text-sm text-muted-foreground">
                      All seller applications have been reviewed.
                    </div>
                  ) : (
                    pendingSellers.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between border-b border-border px-6 py-4 last:border-0"
                      >
                        <div>
                          <div className="text-sm font-medium">{s.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {s.location} · {s.category} · {s.appliedAt}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSellerStatus(s.id, "approved")}
                            className="p-2 border border-border hover:bg-primary hover:text-primary-foreground transition-colors"
                            title="Approve Brand"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleSellerStatus(s.id, "rejected")}
                            className="p-2 border border-border hover:bg-destructive hover:text-white transition-colors"
                            title="Reject Application"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="border border-border bg-card">
                  <div className="border-b border-border px-6 py-4 eyebrow">
                    Live Approved Brands ({approvedSellers.length})
                  </div>
                  <div className="divide-y divide-border">
                    {approvedSellers.map((b) => (
                      <div key={b.id} className="p-4 flex justify-between items-center text-sm">
                        <div>
                          <div className="font-medium">{b.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {b.location} · ID: {b.brandPublicId}
                          </div>
                        </div>
                        <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Active Seller
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "sellers" && (
            <>
              <div className="eyebrow mb-3">Seller Verification & Governance</div>
              <h1 className="font-display text-4xl mb-10">Brand Applications</h1>

              <div className="mb-10">
                <div className="eyebrow mb-4">Pending Review ({pendingSellers.length})</div>
                <div className="border border-border bg-card">
                  {pendingSellers.length === 0 ? (
                    <div className="p-6 text-sm text-muted-foreground">
                      No pending seller applications.
                    </div>
                  ) : (
                    pendingSellers.map((s) => (
                      <div
                        key={s.id}
                        className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] items-center gap-4 border-b border-border px-6 py-4 last:border-0 text-sm"
                      >
                        <div>
                          <div className="font-medium">{s.name}</div>
                          <div className="text-xs text-muted-foreground font-mono">
                            {s.brandPublicId}
                          </div>
                        </div>
                        <div className="text-muted-foreground">{s.location}</div>
                        <div className="text-muted-foreground">{s.category}</div>
                        <div className="text-muted-foreground">{s.email}</div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleSellerStatus(s.id, "approved")}
                            className="bg-foreground px-4 py-2 text-[11px] uppercase tracking-widest text-background hover:opacity-80"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleSellerStatus(s.id, "rejected")}
                            className="border border-border px-4 py-2 text-[11px] uppercase tracking-widest hover:bg-destructive hover:text-white"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="eyebrow mb-4">Approved Brands ({approvedSellers.length})</div>
                <div className="border border-border bg-card divide-y divide-border">
                  {approvedSellers.map((s) => (
                    <div key={s.id} className="p-4 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {s.location} · Contact: {s.email}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono bg-muted px-2 py-0.5 border border-border">
                          {s.brandPublicId}
                        </span>
                        <button
                          onClick={() => handleSellerStatus(s.id, "rejected")}
                          className="text-xs text-destructive hover:underline"
                        >
                          Revoke Approval
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === "products" && (
            <>
              <div className="eyebrow mb-3">Catalogue Moderation</div>
              <h1 className="font-display text-4xl mb-10">All Marketplace Products</h1>

              <div className="border border-border bg-card">
                <div className="grid grid-cols-[80px_1fr_1fr_100px_100px_120px] gap-4 border-b border-border px-4 py-3 text-[11px] uppercase tracking-widest text-muted-foreground">
                  <div></div>
                  <div>Product</div>
                  <div>Brand</div>
                  <div>Price</div>
                  <div>Stock</div>
                  <div>Moderation</div>
                </div>
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="grid grid-cols-[80px_1fr_1fr_100px_100px_120px] items-center gap-4 border-b border-border px-4 py-3 last:border-0 text-sm"
                  >
                    <img src={p.image} alt={p.name} className="h-14 w-12 object-cover bg-muted" />
                    <div>
                      <div className="font-medium truncate">{p.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {categoriesForProduct(p).join(", ")} · {p.gender}
                      </div>
                    </div>
                    <div className="text-muted-foreground">{p.brand}</div>
                    <div className="font-medium">{formatZAR(p.price)}</div>
                    <div>{p.stock} units</div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => removeProduct(p.id)}
                        className="text-xs text-destructive hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "customers" && (
            <>
              <div className="eyebrow mb-3">User Directory</div>
              <h1 className="font-display text-4xl mb-10">Registered Customers</h1>

              <div className="border border-border bg-card">
                <div className="grid grid-cols-[1fr_1fr_1fr_100px_120px] gap-4 border-b border-border px-6 py-3 text-[11px] uppercase tracking-widest text-muted-foreground">
                  <div>Name</div>
                  <div>Email</div>
                  <div>City</div>
                  <div>Orders</div>
                  <div>Spent</div>
                </div>
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="grid grid-cols-[1fr_1fr_1fr_100px_120px] gap-4 border-b border-border px-6 py-4 last:border-0 text-sm"
                  >
                    <div className="font-medium">{o.customerName}</div>
                    <div className="text-muted-foreground">{o.customerEmail}</div>
                    <div className="text-muted-foreground">{o.shippingAddress.city}</div>
                    <div>1</div>
                    <div className="font-medium">{formatZAR(o.totalAmount)}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "revenue" && (
            <>
              <div className="eyebrow mb-3">Marketplace Financials</div>
              <h1 className="font-display text-4xl mb-10">Revenue & Commission Ledger</h1>

              <div className="grid gap-4 md:grid-cols-3 mb-10">
                <MetricCard
                  l="Gross GMV"
                  v={formatZAR(metrics.gmv)}
                  sub="Total customer transaction volume"
                />
                <MetricCard
                  l="Marketplace Commission (10%)"
                  v={formatZAR(metrics.platformRevenue)}
                  sub="Net FrashionCart revenue"
                  highlight
                />
                <MetricCard
                  l="Total Seller Payouts"
                  v={formatZAR(metrics.totalPayouts)}
                  sub="Payable to South African brands"
                />
              </div>

              <div className="border border-border bg-card">
                <div className="border-b border-border px-6 py-4 eyebrow">
                  Recent Marketplace Transactions
                </div>
                {orders.map((o) => (
                  <div
                    key={o.id}
                    className="grid grid-cols-4 gap-4 border-b border-border px-6 py-3.5 last:border-0 text-xs"
                  >
                    <div className="text-muted-foreground">
                      {new Date(o.placedAt).toLocaleDateString("en-ZA")}
                    </div>
                    <div className="font-mono font-medium">
                      {o.orderNumber} ({o.customerName})
                    </div>
                    <div>GMV: {formatZAR(o.totalAmount)}</div>
                    <div className="text-right font-medium text-emerald-600">
                      10% Fee: {formatZAR(o.items.reduce((s, i) => s + i.commissionAmount, 0))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function MetricCard({
  l,
  v,
  sub,
  highlight,
}: {
  l: string;
  v: string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`p-6 border ${highlight ? "bg-foreground text-background border-foreground" : "border-border bg-card"}`}
    >
      <div className={`eyebrow mb-3 ${highlight ? "text-background/60" : ""}`}>{l}</div>
      <div className="font-display text-3xl font-medium">{v}</div>
      <div className={`mt-2 text-xs ${highlight ? "text-background/60" : "text-muted-foreground"}`}>
        {sub}
      </div>
    </div>
  );
}
