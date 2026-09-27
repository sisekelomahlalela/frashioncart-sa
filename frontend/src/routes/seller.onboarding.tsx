import { createFileRoute } from "@tanstack/react-router";
import { RequireRole } from "@/components/require-role";
import { SellerOnboardingWizard } from "@/components/seller-onboarding-wizard";

export const Route = createFileRoute("/seller/onboarding")({
  head: () => ({ meta: [{ title: "Seller application — FashionCart" }] }),
  component: () => (
    <RequireRole roles={["customer", "brand"]}>
      <SellerOnboardingWizard />
    </RequireRole>
  ),
});
