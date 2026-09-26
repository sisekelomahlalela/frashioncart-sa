import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";

export const Route = createFileRoute("/account/terms")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <TermsPage />
    </RequireRole>
  ),
});

function TermsPage() {
  return (
    <AccountLayout title="Terms & policies">
      <div className="max-w-2xl space-y-6 text-sm leading-relaxed text-muted-foreground">
        <p>
          These policies explain how FrashionCart supports shoppers, brands, payments, delivery,
          returns, and personal information.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Policy title="Terms & conditions" />
          <Policy title="Privacy policy" />
          <Policy title="Return policy" />
          <Policy title="Shipping policy" />
          <Policy title="Cookie policy" />
        </div>
      </div>
    </AccountLayout>
  );
}

function Policy({ title }: { title: string }) {
  return (
    <button className="border border-border p-4 text-left text-foreground hover:bg-secondary">
      {title}
      <span className="mt-2 block text-xs text-muted-foreground">
        Policy details will be published before launch.
      </span>
    </button>
  );
}
