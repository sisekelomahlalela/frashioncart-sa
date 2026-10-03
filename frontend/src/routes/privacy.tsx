const LAST_UPDATED = "3 October 2026";

import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy Policy — FrashionCart S.A" }] }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1 py-16 px-6 md:px-10">
        <div className="mx-auto max-w-4xl">
          <header className="mb-10">
            <p className="mb-3 text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Legal
            </p>
            <h1 className="font-display text-4xl md:text-5xl">Privacy Policy</h1>
            <p className="mt-4 text-base text-muted-foreground">Last updated: {LAST_UPDATED}</p>
          </header>

          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert max-w-none space-y-8">
            <section>
              <p>
                FrashionCart S.A. (“FrashionCart”, “we”, “our”, or “us”) is committed to protecting
                the privacy and personal information of customers, sellers, visitors, and other users
                of our website, mobile applications, and related services (“Platform”). This Privacy
                Policy explains how we collect, use, store, disclose, and protect personal
                information in accordance with applicable laws, including the Protection of Personal
                Information Act, 2013 (POPIA), where applicable.
              </p>
            </section>

            <section>
              <h2>1. Information We Collect</h2>
              <p>We may collect personal information in the following ways:</p>
              <ul>
                <li>information you provide directly when creating an account or placing an order;</li>
                <li>contact details such as your name, email address, phone number, and address;</li>
                <li>account and profile information, including preferences and login information;</li>
                <li>transaction details, including purchases, payments, delivery information, and order history;</li>
                <li>communications with us, such as support requests, reviews, and messages;</li>
                <li>device and browser information, including IP address, cookies, and usage data; and</li>
                <li>business information for sellers, such as legal entity details, tax information, banking details, and compliance records.</li>
              </ul>
            </section>

            <section>
              <h2>2. How We Use Personal Information</h2>
              <p>We use personal information to:</p>
              <ul>
                <li>provide and improve the Platform and our services;</li>
                <li>process and fulfil orders;</li>
                <li>support customer service, order updates, and dispute resolution;</li>
                <li>verify identity and prevent fraud, abuse, or unauthorized activity;</li>
                <li>facilitate payment processing and compliance checks;</li>
                <li>manage seller accounts, listings, payouts, and legal obligations;</li>
                <li>send service, transactional, and promotional communications where permitted by law; and</li>
                <li>analyse trends and improve the functionality, security, and user experience of the Platform.</li>
              </ul>
            </section>

            <section>
              <h2>3. Cookies and Tracking Technologies</h2>
              <p>
                We may use cookies, web beacons, and similar technologies to personalise your
                experience, remember your preferences, analyse traffic, and improve security. These
                technologies may collect device information, browsing activity, and interactions with
                the Platform. You can control cookies through your browser settings, although certain
                features may not work correctly if cookies are disabled.
              </p>
            </section>

            <section>
              <h2>4. Payment and Transaction Information</h2>
              <p>
                Payment information is processed through secure third-party payment providers. We do
                not ordinarily store raw card details on our servers. We may retain transaction
                records, payment status, and related references required to complete orders and comply
                with legal and financial obligations.
              </p>
            </section>

            <section>
              <h2>5. Seller Information</h2>
              <p>
                If you sell on FrashionCart, we may collect and process business information needed to
                manage your account, list products, verify identity, process payouts, maintain
                compliance, and support our operations. This may include contact information, legal
                entity details, banking details, tax information, and documents relevant to your
                business profile.
              </p>
            </section>

            <section>
              <h2>6. Disclosure of Information</h2>
              <p>
                We may share personal information with third parties where necessary to provide our
                services, including payment processors, logistics providers, customer support tools,
                fraud detection systems, analytics providers, and professional advisers. We may also
                disclose information where required by law, court order, or regulatory request, or where
                needed to protect the rights, safety, or security of FrashionCart, our users, or the
                public.
              </p>
            </section>

            <section>
              <h2>7. Data Security and Retention</h2>
              <p>
                We implement reasonable technical and organisational safeguards designed to protect the
                personal information we process against unauthorised access, loss, misuse, or
                disclosure. However, no system is completely secure, and we cannot guarantee absolute
                security. We retain personal information only for as long as necessary to fulfil the
                purposes for which it was collected, comply with legal obligations, resolve disputes,
                and enforce our agreements.
              </p>
            </section>

            <section>
              <h2>8. Your Rights</h2>
              <p>
                Depending on your jurisdiction and applicable law, you may have rights to request
                access to, correction of, deletion of, or restriction of processing of your personal
                information. You may also have the right to object to certain processing, request
                information about third-party disclosures, or withdraw consent where processing is based
                on consent. To exercise these rights, please contact us using the details in this
                policy.
              </p>
            </section>

            <section>
              <h2>9. Third-Party Links and Services</h2>
              <p>
                The Platform may include links to or integrations with third-party websites, payment
                providers, social platforms, or marketing tools. FrashionCart is not responsible for the
                privacy practices or content of those third parties. We encourage you to review the
                privacy policies of any third-party services you access through our Platform.
              </p>
            </section>

            <section>
              <h2>10. Children’s Privacy</h2>
              <p>
                Our Platform is not intended for children under the age of 18, and we do not knowingly
                collect personal information from children without valid parental or guardian consent,
                where required by law. If we become aware that a child’s personal information has been
                collected without the required consent, we will take steps to delete it promptly.
              </p>
            </section>

            <section>
              <h2>11. Changes to This Policy</h2>
              <p>
                We may update this Privacy Policy from time to time to reflect changes in our
                practices, legal obligations, or the Platform. Any updated version will be posted on
                this page with a revised effective date. Continued use of the Platform after changes are
                posted constitutes acceptance of the updated policy.
              </p>
            </section>

            <section>
              <h2>12. Contact Us</h2>
              <p>
                If you have any questions, concerns, or requests relating to this Privacy Policy or how
                we handle your personal information, please contact FrashionCart through the official
                support channels available on the Platform or via the contact details published on the
                website.
              </p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
