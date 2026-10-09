import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
import { ShieldCheck, Bell, Sliders, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/account/settings/")({
  head: () => ({ meta: [{ title: "Account Settings — FrashionCart S.A" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller", "brand", "admin", "super_admin"]}>
      <SettingsPage />
    </RequireRole>
  ),
});

function SettingsPage() {
  return (
    <AccountLayout title="Account Settings">
      <div className="max-w-3xl space-y-6">
        <p className="text-sm text-muted-foreground">
          Configure your authentication credentials, privacy controls, communication preferences, and application theme.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <SettingCard
            to="/account/settings/security"
            title="Privacy & Security"
            detail="Password updates, active sessions, POPIA personal data archive, and account deletion."
            icon={<ShieldCheck className="h-5 w-5 text-primary" />}
          />
          <SettingCard
            to="/account/settings/notifications"
            title="Notifications"
            detail="Manage SMS delivery updates, order status notifications, and designer collection previews."
            icon={<Bell className="h-5 w-5 text-primary" />}
          />
          <SettingCard
            to="/account/settings/appearance"
            title="App & Display Settings"
            detail="Luxury Dark/Gold theme mode, South African accent palettes, and accessibility typography."
            icon={<Sliders className="h-5 w-5 text-primary" />}
          />
        </div>
      </div>
    </AccountLayout>
  );
}

function SettingCard({
  to,
  title,
  detail,
  icon,
}: {
  to: string;
  title: string;
  detail: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to as never}
      className="border border-border p-6 bg-card hover:bg-secondary/60 transition-colors flex flex-col justify-between space-y-4 group"
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          {icon}
          <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors" />
        </div>
        <h3 className="font-display text-xl">{title}</h3>
        <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">{detail}</p>
      </div>
      <span className="text-[11px] uppercase tracking-widest text-primary font-medium">
        Configure →
      </span>
    </Link>
  );
}
