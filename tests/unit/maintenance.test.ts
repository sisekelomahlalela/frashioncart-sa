import { afterEach, describe, expect, it } from "vitest";
import {
  createMaintenanceResponse,
  DEFAULT_MAINTENANCE_MODE,
  isMaintenanceAssetPath,
  isMaintenanceModeEnabled,
  renderMaintenancePage,
} from "../../frontend/src/lib/maintenance";

describe("Maintenance mode", () => {
  const originalEnv = process.env.MAINTENANCE_MODE;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.MAINTENANCE_MODE;
    } else {
      process.env.MAINTENANCE_MODE = originalEnv;
    }
  });

  it("defaults to disabled when no override env var is set", () => {
    delete process.env.MAINTENANCE_MODE;
    expect(DEFAULT_MAINTENANCE_MODE).toBe(false);
    expect(isMaintenanceModeEnabled()).toBe(false);
  });

  it("supports MAINTENANCE_MODE environment overrides", () => {
    process.env.MAINTENANCE_MODE = "false";
    expect(isMaintenanceModeEnabled()).toBe(false);

    process.env.MAINTENANCE_MODE = "true";
    expect(isMaintenanceModeEnabled()).toBe(true);
  });

  it("allows only static assets to bypass maintenance HTML", () => {
    expect(isMaintenanceAssetPath("/favicon.ico")).toBe(true);
    expect(isMaintenanceAssetPath("/images/brand-logo-icon.jpg")).toBe(true);
    expect(isMaintenanceAssetPath("/assets/styles.css")).toBe(true);
    expect(isMaintenanceAssetPath("/")).toBe(false);
    expect(isMaintenanceAssetPath("/shop")).toBe(false);
    expect(isMaintenanceAssetPath("/api/payments/payfast/checkout")).toBe(false);
  });

  it("returns 503 HTML for web pages and 503 JSON for API routes", async () => {
    const pageResp = createMaintenanceResponse("/");
    expect(pageResp.status).toBe(503);
    expect(pageResp.headers.get("content-type")).toContain("text/html");
    expect(pageResp.headers.get("retry-after")).toBe("3600");
    expect(pageResp.headers.get("x-robots-tag")).toContain("noindex");
    const html = await pageResp.text();
    expect(html).toContain("FrashionCart");
    expect(html).toContain("Scheduled Maintenance");
    expect(renderMaintenancePage()).toContain("support@frashioncart.com");

    const apiResp = createMaintenanceResponse("/api/webhooks/payfast");
    expect(apiResp.status).toBe(503);
    expect(apiResp.headers.get("content-type")).toContain("application/json");
    const json = (await apiResp.json()) as { error: string };
    expect(json.error).toBe("Service unavailable");
  });
});
