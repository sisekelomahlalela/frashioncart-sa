import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AccountCard, AccountLayout } from "@/components/account-layout";
import { useAuth } from "@/lib/auth-store";
import {
  Clock3,
  Heart,
  MapPin,
  Package,
  Settings2,
  ShieldCheck,
  Sparkles,
  WalletCards,
  RotateCcw,
  FileText,
  Tag,
  Gift,
} from "lucide-react";

export const Route = createFileRoute("/account/")({
  head: () => ({ meta: [{ title: "My Account — FrashionCart S.A" }] }),
  component: AccountOverview,
});

function AccountOverview() {
  const { user } = useAuth();
  return (
    <AccountLayout title="My FrashionCart">
      {user ? (
        <div className="grid gap-4 sm:grid-cols-2 max-w-3xl">
          <AccountCard
            title="Orders"
            description="Track courier deliveries, view itemized receipts, and manage recent purchases."
            to="/account/orders"
          >
            <Package className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Personal details"
            description="Keep your name, contact phone, and curated feed preferences up to date."
            to="/account/profile"
          >
            <Settings2 className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Address book"
            description="Manage your residential and business delivery addresses across South Africa."
            to="/account/addresses"
          >
            <MapPin className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Returns & exchanges"
            description="Book complimentary 30-day door-to-door courier collections."
            to="/account/returns"
          >
            <RotateCcw className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Product reviews"
            description="Share authentic feedback and star ratings on designer pieces you have bought."
            to="/account/reviews"
          >
            <Sparkles className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Payment methods"
            description="Manage your 3D Secure saved cards and explore supported SA payment rails."
            to="/account/payment-methods"
          >
            <WalletCards className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Tax invoices"
            description="Official SARS 15% VAT invoices for completed marketplace purchases."
            to="/account/invoices"
          >
            <FileText className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>

          <AccountCard
            title="Privacy & security"
            description="Update passwords, monitor active sessions, and download your POPIA data."
            to="/account/settings/security"
          >
            <ShieldCheck className="mt-5 h-5 w-5 text-primary" />
          </AccountCard>
        </div>
      ) : (
        <div className="border border-dashed border-border px-6 py-14 text-center max-w-2xl">
          <h2 className="font-display text-3xl">Your account starts here.</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Sign in to access your personal details, order tracking, and saved preferences.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-block bg-foreground px-6 py-3 text-xs uppercase tracking-widest text-background font-medium"
          >
            Sign In
          </Link>
        </div>
      )}

      <div className="mt-10 grid gap-4 sm:grid-cols-3 max-w-3xl border-t border-border pt-6">
        <QuickLink to="/wishlist" icon={<Heart className="h-4 w-4 text-primary" />} label="Wishlist" />
        <QuickLink to="/account/coupons" icon={<Tag className="h-4 w-4 text-primary" />} label="Coupons & offers" />
        <QuickLink to="/account/help" icon={<Clock3 className="h-4 w-4 text-primary" />} label="Help & support" />
      </div>
    </AccountLayout>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link
      to={to as never}
      className="flex min-h-12 items-center gap-3 border border-border p-3 text-xs uppercase tracking-widest hover:bg-secondary/60 transition-colors font-medium"
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
