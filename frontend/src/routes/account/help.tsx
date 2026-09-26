import { createFileRoute } from "@tanstack/react-router";
import { AccountLayout, AccountCard } from "@/components/account-layout";
import { RequireRole } from "@/components/require-role";
export const Route = createFileRoute("/account/help")({
  component: () => (
    <RequireRole roles={["customer", "brand", "admin"]}>
      <HelpPage />
    </RequireRole>
  ),
});
function HelpPage() {
  return (
    <AccountLayout title="Help & support">
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <AccountCard title="Contact FrashionCart" description="Send our support team a message." />
        <AccountCard
          title="Delivery & returns"
          description="Find answers about orders, delivery, and returns."
        />
      </div>
    </AccountLayout>
  );
}
