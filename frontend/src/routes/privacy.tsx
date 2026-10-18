const LAST_UPDATED = "October 2026";

import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ShieldCheck, Lock, Truck, CreditCard, Server, Mail, UserCheck, AlertCircle } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy & POPIA Notice — FrashionCart S.A" },
      {
        name: "description",
        content:
          "Official Privacy Policy and Protection of Personal Information Act (POPIA) compliance statement for FrashionCart S.A.",
      },
      { property: "og:title", content: "Privacy Policy & POPIA Notice — FrashionCart S.A" },
      { property: "og:url", content: "https://frashioncart.com/privacy" },
    ],
    links: [{ rel: "canonical", href: "https://frashioncart.com/privacy" }],
  }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1 py-16 px-6 md:px-10">
        <div className="mx-auto max-w-4xl">
          <header className="mb-12 border-b border-border pb-8">
            <div className="eyebrow mb-3 text-primary">Data Protection & Legal Governance</div>
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl leading-[1.05]">
              Privacy Policy & POPIA Notice
            </h1>
            <p className="mt-4 text-sm text-muted-foreground">
              Last updated: {LAST_UPDATED} · FrashionCart S.A. (Pty) Ltd (Reg. 2026/019283/07)
            </p>
          </header>

          <div className="prose prose-sm md:prose-base prose-neutral dark:prose-invert max-w-none space-y-10">
            {/* Overview Box */}
            <div className="border border-border bg-muted/20 p-6 rounded-sm text-xs leading-relaxed space-y-3">
              <div className="flex items-center gap-2 font-medium text-foreground text-sm">
                <ShieldCheck className="h-4 w-4 text-primary" /> Commitment to Privacy & Lawful Processing
              </div>
              <p className="text-muted-foreground">
                FrashionCart S.A. (“FrashionCart”, “we”, “our”, or “us”) operates a curated South African multi-vendor fashion marketplace. We respect your privacy and process personal information in strict compliance with the South African Protection of Personal Information Act No. 4 of 2013 (POPIA), the Electronic Communications and Transactions Act No. 25 of 2002 (ECTA), and the Consumer Protection Act No. 68 of 2008 (CPA).
              </p>
              <p className="text-muted-foreground">
                <strong>We do not sell your personal information.</strong> We share relevant personal information only with verified service providers (such as payment gateways, logistics partners, and cloud infrastructure) to the extent strictly necessary to operate the marketplace, deliver purchases, and fulfill statutory tax and legal duties.
              </p>
            </div>

            {/* 1. Information We Collect */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">1. Categories of Personal Information We Collect</h2>
              <p>Depending on how you interact with FrashionCart as a customer, designer, or visitor, we collect and process the following categories of information:</p>
              
              <div className="grid gap-4 sm:grid-cols-2 not-prose my-6">
                <div className="border border-border bg-card p-5 rounded-sm">
                  <div className="flex items-center gap-2 font-medium text-sm text-foreground mb-2">
                    <UserCheck className="h-4 w-4 text-primary" /> Account & Identity Information
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    First name, last name, email address, contact telephone number, authentication credentials (managed securely through Firebase Auth), and account role (customer or seller).
                  </p>
                </div>

                <div className="border border-border bg-card p-5 rounded-sm">
                  <div className="flex items-center gap-2 font-medium text-sm text-foreground mb-2">
                    <Truck className="h-4 w-4 text-primary" /> Delivery & Physical Address Data
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Recipient name, delivery phone number, street address, suburb, city, province, postal code, and specific delivery instructions for courier fulfillment.
                  </p>
                </div>

                <div className="border border-border bg-card p-5 rounded-sm">
                  <div className="flex items-center gap-2 font-medium text-sm text-foreground mb-2">
                    <CreditCard className="h-4 w-4 text-primary" /> Orders & Transaction References
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Order numbers, purchased items, sizing selections, invoice amounts in ZAR, payment method choice, and payment gateway transaction references. <em>We never store raw credit card numbers or CVV codes on our servers.</em>
                  </p>
                </div>

                <div className="border border-border bg-card p-5 rounded-sm">
                  <div className="flex items-center gap-2 font-medium text-sm text-foreground mb-2">
                    <Server className="h-4 w-4 text-primary" /> Designer & Merchant Records
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    For sellers: Legal registered entity name, CIPC company registration number, SARS tax/VAT number, store lookbook images, and masked banking settlement details.
                  </p>
                </div>
              </div>
            </section>

            {/* 2. Purposes of Processing */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">2. Purposes of Data Processing</h2>
              <p>We process your personal information for lawful and specific marketplace purposes, including:</p>
              <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground">
                <li><strong>Order Fulfillment & Delivery:</strong> Enabling independent designers to prepare your garments and dispatch them via nationwide courier partners.</li>
                <li><strong>Payment & Settlement Processing:</strong> Authorizing transactions, issuing tax invoices, processing refunds, and managing seller payout disbursements.</li>
                <li><strong>Customer Support & Dispute Resolution:</strong> Responding to buyer inquiries, order tracking assistance, and facilitating returns or size exchanges.</li>
                <li><strong>Platform Security & Fraud Prevention:</strong> Authenticating users, securing login sessions, detecting unauthorized access, and verifying seller applications.</li>
                <li><strong>Legal & Tax Compliance:</strong> Maintaining financial transaction records in accordance with South African tax laws (SARS) and the Companies Act.</li>
              </ul>
            </section>

            {/* 3. Third-Party Service Providers & Operators */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">3. Third-Party Service Providers (Operators)</h2>
              <p>
                To provide our multi-vendor service, we partner with specialized third-party operators who process information on our behalf under strict confidentiality and security standards:
              </p>
              <ul className="list-disc pl-5 space-y-2 text-muted-foreground">
                <li>
                  <strong>Payment Gateways (PayFast & Yoco):</strong> When you pay online, payment credentials are sent directly to PCI-DSS Level 1 certified gateways. FrashionCart receives only encrypted transaction tokens and payment confirmation status.
                </li>
                <li>
                  <strong>Logistics & Courier Partners (e.g. The Courier Guy, RAM Couriers):</strong> We share recipient names, delivery addresses, and contact numbers strictly to execute door-to-door physical delivery and returns collection.
                </li>
                <li>
                  <strong>Cloud Infrastructure & Database (Google Cloud / Firebase & Supabase):</strong> We use managed cloud databases and identity providers to securely store customer accounts, encrypted credentials, and transaction records with Row Level Security (RLS).
                </li>
                <li>
                  <strong>Transactional Communications (Resend):</strong> We use transactional email dispatch to send order receipts, password recovery links, and seller status notifications.
                </li>
              </ul>
            </section>

            {/* 4. Seller & Buyer Information Sharing */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">4. Information Sharing Between Buyers and Sellers</h2>
              <p className="text-muted-foreground leading-relaxed">
                FrashionCart is a multi-vendor marketplace where independent designers fulfill their own orders. When you place an order, the relevant seller receives only the information necessary to fulfill that order: the recipient’s name, delivery address, contact phone number, and ordered products. Sellers are contractually prohibited from using buyer information for unsolicited marketing or unauthorized purposes.
              </p>
            </section>

            {/* 5. Data Retention & Statutory Duties */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">5. Data Retention & Statutory Accounting Obligations</h2>
              <p className="text-muted-foreground leading-relaxed">
                We retain personal information for as long as your account remains active or as needed to provide you with marketplace services. In compliance with Section 29 of the South African Tax Administration Act No. 28 of 2011 and the Companies Act No. 71 of 2008, financial records, tax invoices, and order transaction archives are legally required to be preserved for a minimum period of <strong>5 (five) years</strong>, even if a user requests account deletion.
              </p>
            </section>

            {/* 6. Security Safeguards */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">6. Technical & Organisational Security Safeguards</h2>
              <p className="text-muted-foreground leading-relaxed">
                FrashionCart applies comprehensive administrative, physical, and technical safeguards to protect your personal data against loss, theft, and unauthorized access. These measures include TLS/SSL in-transit encryption, database Row Level Security policies, tokenized authentication sessions, and secure server headers.
              </p>
              <div className="border-l-2 border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 p-4 text-xs text-muted-foreground leading-relaxed">
                <strong>Important Notice:</strong> While we maintain rigorous industry-standard security protocols, no internet transmission or electronic data storage method is 100% impenetrable. We encourage users to maintain unique, confidential account passwords.
              </div>
            </section>

            {/* 7. Cross-Border / Transborder Transfers */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">7. International & Transborder Data Flows</h2>
              <p className="text-muted-foreground leading-relaxed">
                Certain technology infrastructure (such as Google Cloud / Firebase and Supabase) may utilize secure servers located outside South Africa. In accordance with Section 72 of POPIA, we ensure that any cross-border transfer of personal information is subject to binding agreements or legal frameworks providing an adequate level of data protection substantially similar to POPIA.
              </p>
            </section>

            {/* 8. Your Data Rights Under POPIA */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">8. Your POPIA Rights & Self-Service Account Tools</h2>
              <p className="text-muted-foreground leading-relaxed">Under the Protection of Personal Information Act, you have the right to:</p>
              <ul className="list-disc pl-5 space-y-1.5 text-muted-foreground">
                <li><strong>Access Your Information (Section 23):</strong> Request confirmation of what personal information we hold about you. You can instantly download your complete data archive in JSON format via your <Link to="/account/settings/security" className="text-primary underline font-medium">Privacy & Security settings</Link>.</li>
                <li><strong>Correct or Rectify Details (Section 24):</strong> Update your name, phone number, and delivery addresses at any time directly in your <Link to="/account/profile" className="text-primary underline font-medium">Personal details</Link> page.</li>
                <li><strong>Request Deletion (Section 24):</strong> Request deletion of your personal account data, subject to lawful statutory retention requirements for financial and tax records.</li>
                <li><strong>Object to Processing (Section 11(3)):</strong> Object to the processing of personal information on reasonable grounds.</li>
              </ul>
            </section>

            {/* 9. Information Regulator Contact */}
            <section className="space-y-4">
              <h2 className="font-display text-2xl text-foreground">9. Information Regulator & Complaints</h2>
              <p className="text-muted-foreground leading-relaxed">
                If you have concerns about how we handle your personal information, you have the right under POPIA to lodge a complaint with the South African Information Regulator:
              </p>
              <div className="border border-border bg-card p-5 rounded-sm text-xs space-y-1.5 text-muted-foreground">
                <p className="font-medium text-foreground text-sm">The Information Regulator (South Africa)</p>
                <p>JD House, 27 Stiemens Street, Braamfontein, Johannesburg, 2001</p>
                <p>Complaints email: <a href="mailto:POPIAComplaints@inforegulator.org.za" className="text-primary underline">POPIAComplaints@inforegulator.org.za</a></p>
                <p>General inquiries: <a href="mailto:enquiries@inforegulator.org.za" className="text-primary underline">enquiries@inforegulator.org.za</a></p>
                <p>Website: <a href="https://inforegulator.org.za" target="_blank" rel="noopener noreferrer" className="text-primary underline">https://inforegulator.org.za</a></p>
              </div>
            </section>

            {/* 10. Contact Us */}
            <section className="space-y-4 border-t border-border pt-8">
              <h2 className="font-display text-2xl text-foreground">10. Contacting FrashionCart</h2>
              <p className="text-muted-foreground leading-relaxed">
                For questions regarding this Privacy Policy, POPIA compliance, or to submit a formal data inquiry, please contact our support and compliance team:
              </p>
              <div className="text-xs space-y-1 text-muted-foreground">
                <p><strong className="text-foreground">FrashionCart S.A. (Pty) Ltd</strong></p>
                <p>Company Registration: 2026/019283/07</p>
                <p>Email: <a href="mailto:support@frashioncart.co.za" className="text-primary underline">support@frashioncart.co.za</a></p>
                <p>Operating Hubs: Cape Town & Johannesburg, Republic of South Africa</p>
              </div>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
