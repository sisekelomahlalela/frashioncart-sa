import { createFileRoute, Link } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/settings")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <SettingsPage />
    </RequireRole>
  ),
});
function SettingsPage() {
  return (
    <AccountLayout title="Account settings">
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <Card
          to="/account/settings/security"
          title="Privacy & security"
          detail="Password, sessions, data, and account protection."
        />
        <Card
          to="/account/settings/notifications"
          title="Notifications"
          detail="Choose the updates you want to receive."
        />
        <Card
          to="/account/settings/appearance"
          title="App settings"
          detail="Theme, language, text size, and accessibility."
        />
      </div>
    </AccountLayout>
  );
}
function Card({ to, title, detail }: { to: string; title: string; detail: string }) {
  return (
    <Link to={to as never} className="border border-border p-5 hover:bg-secondary">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{detail}</p>
    </Link>
  );
}
