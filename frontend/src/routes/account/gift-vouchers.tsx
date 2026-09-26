import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/gift-vouchers")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <AccountLayout title="Gift vouchers">
        <div className="border border-dashed border-border px-6 py-20 text-center">
          <h2 className="font-display text-3xl">No gift vouchers yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Gift vouchers you receive or purchase will appear here.
          </p>
        </div>
      </AccountLayout>
    </RequireRole>
  ),
});
