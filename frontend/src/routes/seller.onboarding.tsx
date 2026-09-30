import { createFileRoute } from "@tanstack/react-router";
import { RequireRole } from "@/components/require-role";
import { SellerOnboardingWizard } from "@/components/seller-onboarding-wizard";

export const Route = createFileRoute("/seller/onboarding")({
  head: () => ({ meta: [{ title: "Seller application — FrashionCart" }] }),
  component: () => (
    <RequireRole roles={["customer", "seller"]}>
      <SellerOnboardingWizard />
    </RequireRole>
  ),
});
