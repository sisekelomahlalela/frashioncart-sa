import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/settings/security")({
  component: () => (
    <RequireRole roles={["customer", "seller", "admin", "super_admin"]}>
      <SecurityPage />
    </RequireRole>
  ),
});
function SecurityPage() {
  return (
    <AccountLayout title="Privacy & security">
      <div className="max-w-2xl divide-y divide-border border-y border-border">
        <Setting
          title="Local demo profile"
          detail="This browser-only profile has no password or hosted authentication. It is not intended for production use."
        />
        <Setting
          title="Two-factor authentication"
          detail="Multi-factor authentication is not available in this local demo."
        />
        <Setting
          title="Active sessions"
          detail="This profile exists only in the current browser's local storage."
        />
        <Setting
          title="Delete account"
          detail="Permanently remove your account and personal data."
          action="Contact support"
        />
      </div>
    </AccountLayout>
  );
}
function Setting({ title, detail, action }: { title: string; detail: string; action?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-5 py-6">
      <div>
        <h2 className="font-medium">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{detail}</p>
      </div>
      {action && (
        <button className="border border-border px-4 py-2 text-xs uppercase tracking-widest">
          {action}
        </button>
      )}
    </div>
  );
}
