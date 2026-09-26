import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/reviews")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <ReviewsPage />
    </RequireRole>
  ),
});
function ReviewsPage() {
  return (
    <AccountLayout title="Product reviews">
      <div className="border border-dashed border-border px-6 py-20 text-center">
        <h2 className="font-display text-3xl">Your reviews will appear here.</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Purchase a piece to share your experience with the community.
        </p>
      </div>
    </AccountLayout>
  );
}
