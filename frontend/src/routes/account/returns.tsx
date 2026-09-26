import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/returns")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <EmptyPage title="Returns" message="Your eligible returns will appear here." />
    </RequireRole>
  ),
});
function EmptyPage({ title, message }: { title: string; message: string }) {
  return (
    <AccountLayout title={title}>
      <div className="border border-dashed border-border px-6 py-20 text-center">
        <h2 className="font-display text-3xl">Nothing here yet.</h2>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      </div>
    </AccountLayout>
  );
}
