/**
 * Site-wide Maintenance Mode configuration and offline response helpers.
 *
 * Flip `DEFAULT_MAINTENANCE_MODE` to `false` (or set `MAINTENANCE_MODE=false` /
 * `VITE_MAINTENANCE_MODE=false`) when the site is ready to reopen to the public.
 */
export const DEFAULT_MAINTENANCE_MODE = false;

function parseBooleanFlag(value: string | undefined): boolean | undefined {
  if (value === undefined) return undefined;
  const normalized = value.trim().toLowerCase();
  if (normalized === "true" || normalized === "1" || normalized === "yes") return true;
  if (normalized === "false" || normalized === "0" || normalized === "no") return false;
  return undefined;
}

export function isMaintenanceModeEnabled(): boolean {
  const serverOverride =
    typeof process !== "undefined" ? parseBooleanFlag(process.env?.MAINTENANCE_MODE) : undefined;
  if (serverOverride !== undefined) return serverOverride;

  const viteEnv =
    typeof import.meta !== "undefined"
      ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      : undefined;
  const clientOverride = parseBooleanFlag(viteEnv?.VITE_MAINTENANCE_MODE);
  if (clientOverride !== undefined) return clientOverride;

  return DEFAULT_MAINTENANCE_MODE;
}

export function isMaintenanceAssetPath(pathname: string): boolean {
  return (
    pathname === "/favicon.ico" ||
    pathname.startsWith("/images/") ||
    pathname.startsWith("/assets/")
  );
}

export function renderMaintenancePage(): string {
  return `<!doctype html>
<html lang="en-ZA">
  <head>
    <meta charset="utf-8" />
    <title>FrashionCart S.A — Temporarily Offline for Maintenance</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex, nofollow" />
    <style>
      :root {
        color-scheme: dark;
        --bg: #14120f;
        --surface: #1d1a16;
        --text: #f3eee4;
        --muted: #b1a898;
        --gold: #c9a66b;
        --border: #342f28;
        --sa-green: #2e8b57;
        --sa-gold: #d4a63a;
        --sa-red: #c2413b;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        padding: 1.5rem;
        background: radial-gradient(ellipse at top, #28221a 0%, transparent 48rem), var(--bg);
        color: var(--text);
        font: 15px/1.6 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }
      .card {
        width: 100%;
        max-width: 32rem;
        padding: 2.5rem 2rem;
        text-align: center;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 0.5rem;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
      }
      .brand {
        display: flex;
        justify-content: center;
        margin-bottom: 1.25rem;
      }
      .brand-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.95);
        border-radius: 0.375rem;
        padding: 0.375rem 0.75rem;
      }
      .brand-badge img {
        height: 3rem;
        width: auto;
        display: block;
      }
      .eyebrow {
        display: inline-block;
        font-size: 0.7rem;
        font-weight: 600;
        letter-spacing: 0.18em;
        text-transform: uppercase;
        color: var(--gold);
        border: 1px solid rgba(201, 166, 107, 0.35);
        padding: 0.25rem 0.75rem;
        border-radius: 999px;
        margin-bottom: 1rem;
      }
      h1 {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 2rem;
        font-weight: 500;
        line-height: 1.15;
        margin: 0 0 0.75rem;
      }
      p {
        color: var(--muted);
        margin: 0 0 1.25rem;
      }
      .meta {
        margin-top: 1.5rem;
        padding-top: 1.25rem;
        border-top: 1px solid var(--border);
        font-size: 0.85rem;
        color: var(--muted);
      }
      a {
        color: var(--gold);
        text-decoration: none;
        border-bottom: 1px solid rgba(201, 166, 107, 0.4);
      }
      a:hover { border-bottom-color: var(--gold); }
    </style>
  </head>
  <body>
    <main class="card" role="main">
      <div class="brand">
        <span class="brand-badge">
          <img src="/images/logos/brand-mark-transparent.png" alt="FrashionCart" />
        </span>
      </div>
      <div class="eyebrow">Scheduled Maintenance</div>
      <h1>We'll be right back.</h1>
      <p>
        FrashionCart S.A. is currently offline while we perform essential updates and repairs across our storefront, seller tools, and checkout systems.
      </p>
      <p>Thank you for your patience — we're working to restore full service shortly.</p>
      <div class="meta">
        Need urgent assistance? Contact
        <a href="mailto:support@frashioncart.com">support@frashioncart.com</a>
      </div>
    </main>
  </body>
</html>`;
}

export function createMaintenanceResponse(pathname: string): Response {
  const baseHeaders = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Retry-After": "3600",
    "X-Robots-Tag": "noindex, nofollow",
  };

  if (pathname.startsWith("/api/")) {
    return new Response(
      JSON.stringify({
        error: "Service unavailable",
        message: "FrashionCart S.A. is currently offline for maintenance.",
      }),
      {
        status: 503,
        headers: {
          ...baseHeaders,
          "content-type": "application/json; charset=utf-8",
        },
      },
    );
  }

  return new Response(renderMaintenancePage(), {
    status: 503,
    headers: {
      ...baseHeaders,
      "content-type": "text/html; charset=utf-8",
    },
  });
}
