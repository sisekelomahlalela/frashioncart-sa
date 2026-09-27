import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { categoriesForProduct, formatZAR } from "@/lib/mock-data";
import { useProducts } from "@/lib/products-store";
import { useOrders } from "@/lib/orders-store";
import { useAuth } from "@/lib/auth-store";
import { getSupabaseClient } from "@/lib/supabase/client";
import { RequireRole } from "@/components/require-role";
import { SellerApplicationsPanel } from "@/components/admin/seller-applications-panel";
import { LayoutGrid, Users, Package, TrendingUp, LogOut } from "lucide-react";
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

function AdminDashboard() {
  const { logout } = useAuth();
  const { all: products, removeProduct, updateProduct } = useProducts();
  const { orders, getAdminMetrics } = useOrders();
  const [tab, setTab] = useState<Tab>("overview");
  const [sellerCounts, setSellerCounts] = useState({ pending: 0, active: 0 });

  const metrics = getAdminMetrics();
  useEffect(() => {
    let active = true;
    void getSupabaseClient()
      .from("seller_applications")
      .select("status")
      .then(({ data, error }) => {
        if (!active || error) return;
        const rows = data ?? [];
        setSellerCounts({
          pending: rows.filter((row) =>
            ["submitted", "under_review", "action_required"].includes(row.status),
          ).length,
          active: rows.filter((row) => row.status === "approved").length,
        });
      });
    return () => {
      active = false;
    };
  }, []);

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
                ["sellers", Users, `Sellers (${sellerCounts.pending})`],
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
                  v={String(sellerCounts.active)}
                  sub={`${sellerCounts.pending} applications awaiting action`}
                />
                <MetricCard
                  l="Listed Catalogue"
                  v={String(products.length)}
                  sub="Live marketplace products"
                />
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
                <div>
                  <p className="eyebrow mb-1">Seller review queue</p>
                  <p className="text-sm text-muted-foreground">
                    {sellerCounts.pending} applications need review or seller action.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("sellers")}
                  className="min-h-11 border border-border px-4 text-xs uppercase tracking-widest hover:bg-secondary"
                >
                  Open applications
                </button>
              </div>
            </>
          )}

          {tab === "sellers" && <SellerApplicationsPanel />}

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
