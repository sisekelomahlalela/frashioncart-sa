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
        <div className="mx-auto max-w-3xl">
          <h1 className="font-display text-4xl mb-8">Privacy Policy</h1>
          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert space-y-8">
            <section>
              <h2 className="text-xl font-bold mb-4">Introduction</h2>
              <p>
                Welcome to FrashionCart S.A. This Privacy Policy explains how we collect, use,
                disclose, and safeguard your information when you visit our website and use our
                services. Please read this privacy policy carefully.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Information We Collect</h2>
              <p>
                We collect information that you voluntarily provide to us when you register on the
                site, express an interest in obtaining information about us or our products, or when
                you participate in activities on the site.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">How Information Is Used</h2>
              <p>
                We use personal information collected via our site for a variety of business
                purposes, including to facilitate account creation and logon process, and to manage
                user orders.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Cookies</h2>
              <p>
                We may use cookies and similar tracking technologies to access or store information
                to improve your experience on our platform.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Payments & Orders</h2>
              <p>
                All payments are processed securely through our trusted payment providers. We do not
                store raw credit card information on our servers.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Seller Information</h2>
              <p>
                For sellers, we collect necessary business details to comply with legal requirements
                and to facilitate payouts.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Data Security & Retention</h2>
              <p>
                We have implemented appropriate technical and organizational security measures
                designed to protect the security of any personal information we process. We will
                only keep your personal information for as long as it is necessary for the purposes
                set out in this policy.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Third-Party Services</h2>
              <p>
                We may share your information with third parties that perform services for us or on
                our behalf, including payment processing and data analysis.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">User Rights</h2>
              <p>
                Depending on your location, you may have rights regarding your personal data,
                including the right to request access, correction, or deletion.
              </p>
            </section>

            <section>
              <h2 className="text-xl font-bold mb-4">Contact</h2>
              <p>
                For any privacy-related questions, contact information will be provided here by the
                owner.
              </p>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
