import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import {
  createMaintenanceResponse,
  isMaintenanceAssetPath,
  isMaintenanceModeEnabled,
} from "./lib/maintenance";
import { handleServerApiRequest } from "./server/api";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (module) => (module.default ?? module) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

async function normalizeSsrError(response: Response): Promise<Response> {
  if (
    response.status < 500 ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    return response;
  }
  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;
  console.error(consumeLastCapturedError() ?? new Error(`SSR request failed: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function addSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  const isVercelPreview = process.env.VERCEL_ENV === "preview";
  const scriptSrc = isVercelPreview
    ? "script-src 'self' 'unsafe-inline' https://vercel.live"
    : "script-src 'self' 'unsafe-inline'";
  const frameSrc = isVercelPreview
    ? "frame-src 'self' https://sandbox.payfast.co.za https://www.payfast.co.za https://vercel.live"
    : "frame-src 'self' https://sandbox.payfast.co.za https://www.payfast.co.za";

  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set(
    "Content-Security-Policy",
    `default-src 'self'; ${scriptSrc}; worker-src 'self' blob:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self' https://sandbox.payfast.co.za https://www.payfast.co.za https://api.resend.com https://*.supabase.co wss://*.supabase.co${isVercelPreview ? " https://vercel.live wss://ws-us3.pusher.com" : ""}; ${frameSrc}; frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://sandbox.payfast.co.za https://www.payfast.co.za`,
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const url = new URL(request.url);
      if (isMaintenanceModeEnabled() && !isMaintenanceAssetPath(url.pathname)) {
        return addSecurityHeaders(createMaintenanceResponse(url.pathname));
      }

      const apiResponse = await handleServerApiRequest(request, url);
      if (apiResponse) {
        return addSecurityHeaders(apiResponse);
      }

      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return addSecurityHeaders(await normalizeSsrError(response));
    } catch (error) {
      console.error(error);
      return addSecurityHeaders(
        new Response(renderErrorPage(), {
          status: 500,
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
      );
    }
  },
};
