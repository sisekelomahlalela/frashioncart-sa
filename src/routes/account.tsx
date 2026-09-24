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
} from "lucide-react";

export const Route = createFileRoute("/account")({
  head: () => ({ meta: [{ title: "My account — FrashionCart S.A" }] }),
  component: AccountOverview,
});

function AccountOverview() {
  const { user } = useAuth();
  return (
    <AccountLayout>
      {user ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <AccountCard
            title="Orders"
            description="Track deliveries and view your purchase history."
            to="/account/orders"
          >
            <Package className="mt-5 h-5 w-5" />
          </AccountCard>
          <AccountCard
            title="Personal details"
            description="Keep your name, contact details, and profile current."
            to="/account/profile"
          >
            <Settings2 className="mt-5 h-5 w-5" />
          </AccountCard>
          <AccountCard
            title="Address book"
            description="Manage delivery addresses for faster checkout."
            to="/account/addresses"
          >
            <MapPin className="mt-5 h-5 w-5" />
          </AccountCard>
          <AccountCard
            title="Product reviews"
            description="Share feedback on pieces you have bought."
            to="/account/reviews"
          >
            <Sparkles className="mt-5 h-5 w-5" />
          </AccountCard>
          <AccountCard
            title="Payment methods"
            description="Manage your saved payment preferences securely."
            to="/account/payment-methods"
          >
            <WalletCards className="mt-5 h-5 w-5" />
          </AccountCard>
          <AccountCard
            title="Privacy & security"
            description="Protect your account and control your data."
            to="/account/settings/security"
          >
            <ShieldCheck className="mt-5 h-5 w-5" />
          </AccountCard>
        </div>
      ) : (
        <div className="border border-dashed border-border px-6 py-14 text-center">
          <h2 className="font-display text-3xl">Your account starts here.</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Explore the account options, then sign in at the bottom to access your personal
            information.
          </p>
        </div>
      )}
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        <QuickLink to="/wishlist" icon={<Heart />} label="Wishlist" />
        <QuickLink to="/account/settings/appearance" icon={<Settings2 />} label="App settings" />
        <QuickLink to="/account/help" icon={<Clock3 />} label="Help & support" />
      </div>
    </AccountLayout>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: ReactNode; label: string }) {
  return (
    <Link
      to={to as never}
      className="flex min-h-14 items-center gap-3 border-b border-border text-sm hover:text-muted-foreground"
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
