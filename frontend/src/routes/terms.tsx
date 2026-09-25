import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms & Conditions — FrashionCart S.A" }] }),
  component: TermsAndConditions,
});

function TermsAndConditions() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 py-16 px-6 md:px-10">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-4xl mb-8">Terms & Conditions</h1>
          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert space-y-8">
            <section>
              <h2 className="text-xl font-bold mb-4">Terms of Use</h2>
              <p>
                Welcome to FrashionCart S.A. By accessing or using our platform, you agree to be
                bound by these Terms and Conditions.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Marketplace Rules</h2>
              <p>
                FrashionCart is a curated marketplace. All users must maintain a respectful
                environment and comply with all applicable South African laws.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Customer Accounts</h2>
              <p>
                Customers must provide accurate information when creating an account and are
                responsible for maintaining the confidentiality of their credentials.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Seller Accounts</h2>
              <p>
                Sellers are responsible for the accuracy of their product listings, fulfillment of
                orders, and compliance with our vendor policies.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Products & Orders</h2>
              <p>
                Product availability and pricing are subject to change. We reserve the right to
                refuse or cancel any order.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Payments & Shipping</h2>
              <p>
                Payments are processed securely. Shipping timelines depend on the individual
                sellers. Customers will be provided with tracking information where applicable.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Returns & Refunds</h2>
              <p>
                Our return policy adheres to the Consumer Protection Act (CPA) of South Africa.
                Specific return windows and conditions apply to different categories of goods.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Reviews</h2>
              <p>
                Users may post reviews, provided the content is not illegal, obscene, threatening,
                or defamatory.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Intellectual Property</h2>
              <p>
                All content on this site is the property of FrashionCart or its content suppliers
                and is protected by intellectual property laws.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Prohibited Activities & Account Suspension</h2>
              <p>
                We reserve the right to terminate accounts that engage in fraudulent or prohibited
                activities, without prior notice.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Limitation of Liability</h2>
              <p>
                FrashionCart will not be liable for any indirect, incidental, or consequential
                damages arising from the use of our services.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Changes to Terms</h2>
              <p>
                We reserve the right to modify these terms at any time. Continued use of the
                platform constitutes acceptance of the new terms.
              </p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
