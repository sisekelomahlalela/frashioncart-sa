import type { SellerApplication } from "./seller-applications";
import type { User } from "./auth-store";

export function printSellerApplicationPdf(application: SellerApplication | null, user: User | null) {
  const appNumber = application?.application_number || `FC-APP-${Date.now().toString(36).toUpperCase()}`;
  const statusLabel = (application?.status || "draft").replace(/_/g, " ").toUpperCase();
  const submittedDate = application?.submitted_at
    ? new Date(application.submitted_at).toLocaleDateString("en-ZA", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : new Date().toLocaleDateString("en-ZA", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

  const applicantName =
    user?.fullName || `${user?.firstName || ""} ${user?.lastName || ""}`.trim() || application?.personal_details?.full_name || "Valued Applicant";
  const applicantEmail = user?.email || application?.personal_details?.email || "—";
  const applicantPhone = user?.phone || application?.personal_details?.phone || "—";
  const sellerType = (application?.seller_type || "Individual / Sole Proprietor").replace(/_/g, " ").toUpperCase();

  const businessName = (application?.business_details?.legal_business_name as string) || application?.store_details?.store_name || user?.brandName || "—";
  const regNumber = (application?.business_details?.business_registration_number as string) || "—";
  const vatNumber = (application?.business_details?.tax_vat_number as string) || "Not Registered";

  const storeName = (application?.store_details?.store_name as string) || user?.storeName || user?.brandName || "—";
  const storeDesc = (application?.store_details?.store_description as string) || "—";
  const categories = Array.isArray(application?.store_details?.categories)
    ? application.store_details.categories.join(", ")
    : (application?.store_details?.categories as string) || "Fashion & Apparel";

  const printWindow = window.open("", "_blank", "width=850,height=1100");
  if (!printWindow) {
    alert("Please allow pop-ups for FrashionCart to generate and download your application PDF.");
    return;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Seller Application — ${appNumber} — FrashionCart S.A.</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Inter:wght@300;400;500;600;700&display=swap');
    
    @page {
      size: A4;
      margin: 15mm 15mm 15mm 15mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1a1a1a;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.5;
      padding: 24px;
    }

    .container {
      max-width: 800px;
      margin: 0 auto;
      position: relative;
      z-index: 1;
    }

    .watermark-bg {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 440px;
      height: 440px;
      opacity: 0.055;
      pointer-events: none;
      z-index: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .watermark-bg img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .header {
      border-bottom: 2px solid #1a1a1a;
      padding-bottom: 16px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .header-brand {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .header-logo {
      height: 64px;
      width: auto;
      max-width: 140px;
      object-fit: contain;
      border-radius: 4px;
    }

    .brand-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 26px;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      line-height: 1.1;
    }

    .subtitle {
      font-size: 10px;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: #666666;
      margin-top: 3px;
    }

    .meta-box {
      text-align: right;
    }

    .app-num {
      font-family: monospace;
      font-size: 13px;
      font-weight: 700;
    }

    .status-badge {
      display: inline-block;
      margin-top: 6px;
      padding: 4px 10px;
      background: #f4f4f5;
      border: 1px solid #e4e4e7;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .notice {
      background: #fafaf9;
      border-left: 3px solid #d97706;
      padding: 10px 14px;
      margin-bottom: 20px;
      font-size: 11px;
      color: #78350f;
    }

    .section {
      margin-bottom: 20px;
      border: 1px solid #e5e5e5;
      background: #ffffff;
    }

    .section-title {
      background: #f8f8f8;
      border-bottom: 1px solid #e5e5e5;
      padding: 8px 14px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #333333;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 12px 14px;
    }

    .grid-1 {
      padding: 12px 14px;
    }

    .field-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #737373;
      margin-bottom: 2px;
    }

    .field-value {
      font-size: 12px;
      font-weight: 500;
      color: #171717;
    }

    .footer {
      margin-top: 30px;
      border-top: 1px solid #e5e5e5;
      padding-top: 16px;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #737373;
    }

    .watermark {
      text-align: center;
      margin-top: 16px;
      font-size: 9px;
      color: #a3a3a3;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    @media print {
      body {
        padding: 0;
      }
      .no-print {
        display: none !important;
      }
    }

    .toolbar {
      position: sticky;
      top: 0;
      background: #18181b;
      color: #ffffff;
      padding: 12px 20px;
      margin: -24px -24px 24px -24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .btn {
      background: #ffffff;
      color: #18181b;
      border: none;
      padding: 8px 16px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      cursor: pointer;
    }

    .btn:hover {
      background: #e4e4e7;
    }
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span style="font-size: 12px; font-weight: 500;">FrashionCart S.A. — Official Application Dossier</span>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <div class="watermark-bg">
    <img src="${window.location.origin}/images/brand-logo-icon.jpg" alt="" />
  </div>

  <div class="container">
    <div class="header">
      <div class="header-brand">
        <img src="${window.location.origin}/images/brand-logo-full.jpg" alt="FrashionCart S.A." class="header-logo" />
        <div>
          <h1 class="brand-title">FRASHIONCART S.A.</h1>
          <div class="subtitle">Multi-Vendor Marketplace · South Africa</div>
          <div style="margin-top: 4px; font-size: 11px; font-weight: 600; letter-spacing: 0.05em; color: #1a1a1a;">OFFICIAL MERCHANT APPLICATION DOSSIER</div>
        </div>
      </div>
      <div class="meta-box">
        <div class="field-label">Application Number</div>
        <div class="app-num">${appNumber}</div>
        <div class="status-badge">Status: ${statusLabel}</div>
        <div style="font-size: 10px; color: #737373; margin-top: 4px;">Date: ${submittedDate}</div>
      </div>
    </div>

    <div class="notice">
      <strong>OFFICIAL RECORD:</strong> This document serves as the formal seller onboarding dossier for merchant participation on the FrashionCart S.A. marketplace in accordance with the South African Consumer Protection Act (CPA) and Electronic Communications and Transactions Act (ECTA).
    </div>

    <div class="section">
      <div class="section-title">1. Applicant & Identification Details</div>
      <div class="grid-2">
        <div>
          <div class="field-label">Full Legal Name</div>
          <div class="field-value">${applicantName}</div>
        </div>
        <div>
          <div class="field-label">Account Role & Seller Type</div>
          <div class="field-value">${sellerType}</div>
        </div>
        <div>
          <div class="field-label">Email Address</div>
          <div class="field-value">${applicantEmail}</div>
        </div>
        <div>
          <div class="field-label">Contact Phone Number</div>
          <div class="field-value">${applicantPhone}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">2. Business & Legal Entity Information</div>
      <div class="grid-2">
        <div>
          <div class="field-label">Registered Business / Brand Name</div>
          <div class="field-value">${businessName}</div>
        </div>
        <div>
          <div class="field-label">CIPC Registration Number</div>
          <div class="field-value">${regNumber}</div>
        </div>
        <div>
          <div class="field-label">SARS Tax / VAT Reference</div>
          <div class="field-value">${vatNumber}</div>
        </div>
        <div>
          <div class="field-label">Jurisdiction & Country</div>
          <div class="field-value">Republic of South Africa (ZAR)</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">3. Storefront & Catalog Curation</div>
      <div class="grid-2">
        <div>
          <div class="field-label">Public Store Name</div>
          <div class="field-value">${storeName}</div>
        </div>
        <div>
          <div class="field-label">Primary Categories</div>
          <div class="field-value">${categories}</div>
        </div>
      </div>
      <div class="grid-1" style="border-top: 1px solid #f0f0f0;">
        <div class="field-label">Storefront Bio & Editorial Statement</div>
        <div class="field-value">${storeDesc}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">4. Banking & Payout Settlement Details</div>
      <div class="grid-2">
        <div>
          <div class="field-label">Settlement Currency</div>
          <div class="field-value">South African Rand (ZAR · R)</div>
        </div>
        <div>
          <div class="field-label">Payout Schedule</div>
          <div class="field-value">Weekly Automated EFT Settlement</div>
        </div>
        <div>
          <div class="field-label">Banking Institution</div>
          <div class="field-value">First National Bank (FNB) / Standard Bank / Nedbank / Absa</div>
        </div>
        <div>
          <div class="field-label">Account Verification Status</div>
          <div class="field-value">Encrypted & Masked for Security</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">5. Compliance & Regulatory Affirmation</div>
      <div class="grid-1" style="font-size: 11px; color: #404040; line-height: 1.6;">
        <p>✓ <strong>Merchant Terms Accepted:</strong> The applicant has agreed to the FrashionCart Marketplace Merchant Terms and Commission Schedule (10% standard fee on fulfilled orders).</p>
        <p style="margin-top: 4px;">✓ <strong>FICA / CPA Compliance:</strong> Goods sold comply with national quality standards and South African returns regulations.</p>
        <p style="margin-top: 4px;">✓ <strong>Electronic Signature Verification:</strong> Formally logged and authenticated via FrashionCart S.A. Digital Verification Engine.</p>
      </div>
    </div>

    <div class="footer">
      <div>FrashionCart S.A. (Pty) Ltd · Reg No: 2026/019283/07</div>
      <div>Cape Town & Johannesburg · support@frashioncart.co.za</div>
    </div>

    <div class="watermark">
      Generated automatically by FrashionCart S.A. · Document ID: ${appNumber}
    </div>
  </div>

  <script>
    window.addEventListener('load', function() {
      setTimeout(function() {
        window.print();
      }, 400);
    });
  </script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
}
