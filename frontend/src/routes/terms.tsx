import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

const LAST_UPDATED = "3 October 2026";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — FrashionCart S.A" },
      {
        name: "description",
        content:
          "Terms and Conditions of use and sale for FrashionCart S.A., including consumer rights under the South African Consumer Protection Act (CPA).",
      },
      { property: "og:title", content: "Terms & Conditions — FrashionCart S.A" },
      { property: "og:url", content: "https://frashioncart.com/terms" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/terms" }],
  }),
  component: TermsAndConditions,
});

function TermsAndConditions() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 py-16 px-6 md:px-10">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10">
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Legal
            </p>
            <h1 className="font-display text-4xl md:text-5xl">Terms & Conditions</h1>
            <p className="mt-4 text-base text-muted-foreground">Last updated: {LAST_UPDATED}</p>
          </header>

          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert max-w-none space-y-8">
            <section>
              <p>
                Welcome to FrashionCart S.A. These Terms and Conditions (“Terms”) govern your access
                to and use of the FrashionCart website, mobile applications, marketplace, and related
                services (“Platform”). By accessing or using the Platform, creating an account,
                placing an order, or purchasing products through FrashionCart, you agree to these
                Terms. If you do not agree with these Terms, please do not use the Platform.
              </p>
            </section>

            <section>
              <h2>1. About FrashionCart</h2>
              <p>
                FrashionCart is a digital fashion marketplace that connects customers with
                independent fashion brands, designers, retailers, and other approved sellers.
                Unless expressly stated otherwise, products displayed on FrashionCart are supplied
                by independent third-party sellers (“Sellers”). FrashionCart may provide the
                technology, marketplace, payment facilitation, customer-support, and related services
                through which transactions are conducted.
              </p>
            </section>

            <section>
              <h2>2. Eligibility</h2>
              <p>
                You may use the Platform only if you are legally capable of entering into a binding
                agreement. Where an account is created on behalf of a business or organisation, the
                person creating the account represents that they have authority to act on behalf of
                that organisation.
              </p>
            </section>

            <section>
              <h2>3. User Accounts</h2>
              <p>You may be required to create an account to access certain features. You agree to:</p>
              <ul>
                <li>provide accurate information;</li>
                <li>keep your information up to date;</li>
                <li>maintain the confidentiality of your login credentials;</li>
                <li>not share your account with unauthorized persons;</li>
                <li>notify us of suspected unauthorized access; and</li>
                <li>accept responsibility for activities conducted through your account, subject to applicable law.</li>
              </ul>
              <p>
                FrashionCart may suspend or terminate an account where there is reasonable evidence
                of fraud, abuse, unlawful activity, security concerns, or material violation of these
                Terms.
              </p>
            </section>

            <section>
              <h2>4. Marketplace and Sellers</h2>
              <p>
                FrashionCart is a marketplace and may facilitate transactions between customers and
                independent Sellers. Each Seller is responsible for:
              </p>
              <ul>
                <li>the legality of its products;</li>
                <li>product descriptions;</li>
                <li>product quality;</li>
                <li>product authenticity;</li>
                <li>stock availability;</li>
                <li>fulfilment;</li>
                <li>warranties applicable to its products; and</li>
                <li>compliance with applicable laws.</li>
              </ul>
              <p>
                FrashionCart may verify Sellers and remove listings that violate applicable law or
                FrashionCart policies.
              </p>
            </section>

            <section>
              <h2>5. Product Information</h2>
              <p>
                We and our Sellers make reasonable efforts to ensure that product information is
                accurate. However, product colours may appear differently depending on your device and
                display settings. Product availability, descriptions, prices, and specifications may
                change without notice before an order is accepted. If a material error is discovered
                after an order has been placed, we will take reasonable steps to notify you and
                provide the remedies required by applicable law.
              </p>
            </section>

            <section>
              <h2>6. Prices</h2>
              <p>
                Prices displayed on the Platform will be shown in the applicable currency. Where
                applicable, prices will identify or incorporate taxes and other mandatory charges in
                accordance with applicable law. Delivery charges, where applicable, will be
                displayed before you complete your purchase. FrashionCart reserves the right to
                correct pricing errors before an order is accepted.
              </p>
            </section>

            <section>
              <h2>7. Orders</h2>
              <p>
                Submitting an order constitutes an offer to purchase the selected products. An order
                is not necessarily accepted merely because you have received an automated order
                acknowledgement. An order may be rejected or cancelled where:
              </p>
              <ul>
                <li>the product is unavailable;</li>
                <li>there is a material pricing or listing error;</li>
                <li>payment cannot be verified;</li>
                <li>fraud or unauthorized activity is suspected;</li>
                <li>the Seller cannot fulfil the order; or</li>
                <li>cancellation is otherwise permitted by law.</li>
              </ul>
              <p>
                Where payment has already been made and the order is cancelled, the applicable refund
                will be processed in accordance with our Refund Policy and applicable law.
              </p>
            </section>

            <section>
              <h2>8. Payment</h2>
              <p>
                Payments may be processed through third-party payment service providers. You
                authorize the applicable payment provider to process the payment associated with your
                order. FrashionCart does not ordinarily store complete payment-card information where
                the payment processor handles that information. Payment processing is subject to the
                terms and security procedures of the applicable payment provider.
              </p>
            </section>

            <section>
              <h2>9. Delivery</h2>
              <p>
                Delivery times and delivery charges will be communicated during checkout or in the
                applicable product information. Delivery may be performed by FrashionCart, a Seller,
                or an independent logistics provider. Delivery dates are estimates unless expressly
                stated otherwise. For further information, please see our Shipping & Delivery Policy.
              </p>
            </section>

            <section>
              <h2>10. Returns, Refunds and Exchanges</h2>
              <p>
                Returns, refunds, and exchanges are governed by our Returns, Refunds & Exchanges
                Policy and applicable South African consumer-protection law. Nothing in these Terms
                is intended to remove or reduce any mandatory consumer rights.
              </p>
            </section>

            <section>
              <h2>11. Customer Responsibilities</h2>
              <p>You agree not to:</p>
              <ul>
                <li>use the Platform for unlawful purposes;</li>
                <li>impersonate another person;</li>
                <li>provide fraudulent information;</li>
                <li>interfere with Platform security;</li>
                <li>introduce malicious software;</li>
                <li>attempt unauthorized access;</li>
                <li>scrape or systematically copy Platform content without permission;</li>
                <li>use the Platform to commit fraud;</li>
                <li>infringe intellectual-property rights; or</li>
                <li>interfere with another user’s use of the Platform.</li>
              </ul>
            </section>

            <section>
              <h2>12. Intellectual Property</h2>
              <p>
                The FrashionCart name, logo, website design, software, graphics, text, interfaces,
                and other Platform materials are owned by or licensed to FrashionCart unless
                otherwise stated. You may not reproduce, distribute, modify, sell, or commercially
                exploit FrashionCart intellectual property without prior written permission. Seller
                trademarks, photographs, and product content remain the property of the applicable
                Seller or rights holder, subject to the licences granted to FrashionCart.
              </p>
            </section>

            <section>
              <h2>13. User-Generated Content</h2>
              <p>
                Where the Platform allows reviews, comments, photographs, or other content to be
                submitted, you remain responsible for the content you submit. You must not submit
                content that is unlawful, defamatory, fraudulent, abusive, discriminatory, misleading,
                or infringing of another person’s rights. By submitting content, you grant
                FrashionCart a non-exclusive licence to host, display, and use that content for
                operating and promoting the Platform, subject to applicable law.
              </p>
            </section>

            <section>
              <h2>14. Reviews</h2>
              <p>
                Customers may be invited to review products or Sellers. Reviews should reflect genuine
                customer experiences. FrashionCart may remove reviews that are fraudulent, abusive,
                unlawful, commercially manipulated, or otherwise violate our policies.
              </p>
            </section>

            <section>
              <h2>15. Third-Party Services</h2>
              <p>
                The Platform may contain links to or integrations with third-party services.
                FrashionCart is not responsible for the independent policies, security, availability,
                or content of third-party services. Use of those services may be subject to separate
                terms.
              </p>
            </section>

            <section>
              <h2>16. Privacy</h2>
              <p>
                Your use of the Platform is also governed by our Privacy Policy. The Privacy Policy
                explains how FrashionCart collects, uses, stores, and protects personal information.
                FrashionCart will process personal information in accordance with applicable privacy
                laws, including POPIA where applicable.
              </p>
            </section>

            <section>
              <h2>17. Platform Availability</h2>
              <p>
                We aim to maintain reliable Platform availability but do not guarantee uninterrupted
                access. The Platform may occasionally be unavailable because of maintenance, software
                updates, technical failures, security incidents, third-party service interruptions,
                telecommunications failures, or circumstances outside our reasonable control.
              </p>
            </section>

            <section>
              <h2>18. Warranties and Liability</h2>
              <p>
                Nothing in these Terms excludes or limits a right, warranty, or remedy that cannot
                legally be excluded or limited. To the maximum extent permitted by applicable law,
                FrashionCart will not be responsible for losses arising solely from circumstances
                outside our reasonable control. Where a product is supplied by an independent Seller,
                the Seller remains responsible for obligations relating specifically to that product,
                subject to applicable law.
              </p>
            </section>

            <section>
              <h2>19. Indemnity</h2>
              <p>
                To the extent permitted by law, you agree to indemnify FrashionCart against losses or
                claims arising directly from your unlawful, fraudulent, or negligent conduct, or from
                your breach of these Terms. This includes losses caused by misuse of the Platform,
                unauthorized access, or infringement of third-party rights.
              </p>
            </section>

            <section>
              <h2>20. Changes to Terms</h2>
              <p>
                FrashionCart reserves the right to update or amend these Terms from time to time.
                Continued use of the Platform after changes are posted constitutes your acceptance of
                the revised Terms. If any provision is found to be unenforceable, the remaining
                provisions will continue in full force and effect.
              </p>
            </section>

            <section>
              <h2>Contact</h2>
              <p>
                If you have any questions about these Terms, please contact FrashionCart through the
                official support channels made available on the Platform.
              </p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
