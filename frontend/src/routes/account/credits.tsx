import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/credits")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <AccountLayout title="Credits & refunds">
        <div className="border border-dashed border-border px-6 py-20 text-center">
          <h2 className="font-display text-3xl">No credits or refunds.</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account balance and refund history will appear here.
          </p>
        </div>
      </AccountLayout>
    </RequireRole>
  ),
});
