import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/payment-methods")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <PaymentPage />
    </RequireRole>
  ),
});
function PaymentPage() {
  return (
    <AccountLayout title="Payment methods">
      <div className="max-w-2xl border border-dashed border-border px-6 py-20 text-center">
        <h2 className="font-display text-3xl">No saved payment methods.</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Payment details are handled securely during checkout.
        </p>
      </div>
    </AccountLayout>
  );
}
