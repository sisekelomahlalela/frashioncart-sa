/**
 * Luxury branded email template generator for FrashionCart S.A.
 * Compatible with all major email clients (Outlook, Apple Mail, Gmail, Android).
 */

export type BrandedEmailOptions = {
  title: string;
  preheader?: string;
  contentHtml: string;
  ctaText?: string;
  ctaUrl?: string;
  secondaryNotice?: string;
  footerNotice?: string;
};

export function renderBrandedEmailHtml(options: BrandedEmailOptions): string {
  const {
    title,
    preheader = "FrashionCart S.A. — Independent South African Fashion Marketplace",
    contentHtml,
    ctaText,
    ctaUrl,
    secondaryNotice,
    footerNotice,
  } = options;

  const currentYear = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${escapeHtml(title)}</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td, a { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif !important; }
  </style>
  <![endif]-->
  <style type="text/css">
    /* Client-specific Resets */
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
    table { border-collapse: collapse !important; }
    body { height: 100% !important; margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #0c0c0c; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    
    /* Hover and Responsive */
    @media only screen and (max-width: 600px) {
      .container-table { width: 100% !important; }
      .mobile-padding { padding-left: 20px !important; padding-right: 20px !important; }
      .mobile-stack { display: block !important; width: 100% !important; }
      .mobile-header-text { font-size: 20px !important; line-height: 28px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #0c0c0c; color: #f2f0ea;">
  <!-- Hidden Preheader -->
  <div style="display: none; font-size: 1px; color: #0c0c0c; line-height: 1px; max-height: 0px; max-width: 0px; opacity: 0; overflow: hidden;">
    ${escapeHtml(preheader)}
  </div>

  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #0c0c0c;">
    <tr>
      <td align="center" style="padding: 32px 12px 48px 12px;">
        <!-- Main Email Container -->
        <table border="0" cellpadding="0" cellspacing="0" width="100%" class="container-table" style="max-width: 600px; background-color: #141414; border: 1px solid #282828; border-radius: 4px; overflow: hidden; box-shadow: 0 8px 32px rgba(0, 0, 0, 0.45);">
          
          <!-- Top Accent Gold & Flag Bar -->
          <tr>
            <td style="background: linear-gradient(90deg, #d4af37 0%, #007a4d 35%, #ffb612 50%, #de3831 65%, #d4af37 100%); height: 4px; font-size: 1px; line-height: 1px;">&nbsp;</td>
          </tr>

          <!-- Header / Brand Wordmark -->
          <tr>
            <td align="center" style="padding: 36px 32px 24px 32px; border-bottom: 1px solid #242424; background-color: #161616;">
              <table border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="https://frashioncart.com" target="_blank" style="text-decoration: none; color: #ffffff;">
                      <div style="font-family: 'Playfair Display', Georgia, 'Times New Roman', serif; font-size: 22px; font-weight: 700; letter-spacing: 0.5px; color: #ffffff;">
                        FrashionCart <span style="font-weight: 800;"><span style="color: #007a4d;">S</span><span style="color: #ffb612;">.</span><span style="color: #de3831;">A</span></span>
                      </div>
                      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 10px; text-transform: uppercase; letter-spacing: 2.5px; color: #c5a059; margin-top: 4px;">
                        Independent South African Fashion
                      </div>
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Content Area -->
          <tr>
            <td class="mobile-padding" style="padding: 36px 36px 28px 36px; font-size: 15px; line-height: 24px; color: #e8e6e1;">
              ${contentHtml}
              
              ${ctaText && ctaUrl ? `
              <!-- Call to Action Button -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-top: 32px; margin-bottom: 16px;">
                <tr>
                  <td align="center">
                    <table border="0" cellpadding="0" cellspacing="0">
                      <tr>
                        <td align="center" style="border-radius: 2px; background-color: #d4af37;">
                          <a href="${escapeHtml(ctaUrl)}" target="_blank" style="font-size: 13px; font-weight: 600; text-transform: uppercase; letter-spacing: 1.5px; color: #0c0c0c; text-decoration: none; padding: 14px 28px; display: inline-block; border-radius: 2px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                            ${escapeHtml(ctaText)} &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              ` : ""}

              ${secondaryNotice ? `
              <div style="margin-top: 24px; padding: 14px 18px; background-color: #1a1a1a; border-left: 3px solid #d4af37; font-size: 13px; color: #b5b3ad; line-height: 20px; border-radius: 2px;">
                ${secondaryNotice}
              </div>
              ` : ""}
            </td>
          </tr>

          <!-- Need Help / Support Banner -->
          <tr>
            <td class="mobile-padding" style="padding: 20px 36px; background-color: #181818; border-top: 1px solid #242424; font-size: 13px; color: #9c9a94; line-height: 20px;">
              <table border="0" cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td>
                    <strong style="color: #ffffff;">Need assistance?</strong> Our concierge support team is here to help. Contact us anytime at <a href="mailto:support@frashioncart.com" style="color: #d4af37; text-decoration: underline;">support@frashioncart.com</a>.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer Area -->
          <tr>
            <td class="mobile-padding" style="padding: 32px 36px 36px 36px; background-color: #101010; border-top: 1px solid #1f1f1f; font-size: 11px; line-height: 18px; color: #6e6c66; text-align: center;">
              <p style="margin: 0 0 10px 0; color: #8c8a84; font-size: 12px; font-weight: 500;">
                FrashionCart S.A. (Pty) Ltd. · Cape Town & Johannesburg, South Africa
              </p>
              <p style="margin: 0 0 12px 0;">
                ${footerNotice || "This is an official transactional notification regarding your account or order with FrashionCart S.A."}
              </p>
              <p style="margin: 0; color: #6e6c66;">
                <a href="https://frashioncart.com" target="_blank" style="color: #9c9a94; text-decoration: none; margin: 0 6px;">Storefront</a> &bull;
                <a href="https://frashioncart.com/shop" target="_blank" style="color: #9c9a94; text-decoration: none; margin: 0 6px;">Catalog</a> &bull;
                <a href="https://frashioncart.com/privacy" target="_blank" style="color: #9c9a94; text-decoration: none; margin: 0 6px;">Privacy Policy</a> &bull;
                <a href="https://frashioncart.com/terms" target="_blank" style="color: #9c9a94; text-decoration: none; margin: 0 6px;">Terms of Service</a>
              </p>
              <p style="margin: 14px 0 0 0; color: #52504c; font-size: 10px;">
                &copy; ${currentYear} FrashionCart S.A. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function escapeHtml(unsafe: string): string {
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
