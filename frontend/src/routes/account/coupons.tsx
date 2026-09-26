import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/coupons")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <EmptyPage
        title="Coupons & offers"
        message="Personal offers will appear here when available."
      />
    </RequireRole>
  ),
});
function EmptyPage({ title, message }: { title: string; message: string }) {
  return (
    <AccountLayout title={title}>
      <div className="border border-dashed border-border px-6 py-20 text-center">
        <h2 className="font-display text-3xl">No offers yet.</h2>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      </div>
    </AccountLayout>
  );
}
