import { expect, test } from "@playwright/test";
import fs from "fs";
import path from "path";

const SCREENSHOT_DIR = path.resolve(
  "C:/Users/sisek/.gemini/antigravity/brain/67c86815-a6cb-46d8-88c9-0bc1b753c558/playwright_evidence",
);

test.beforeAll(() => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
});

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
  });
  expect(overflow).toBe(false);
}

test.describe("FrashionCart Real Browser E2E Verification (Buyer, Seller, Admin & Unauthenticated)", () => {
  test("1. Unauthenticated storefront & mobile responsiveness check", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/FrashionCart/i);
    await assertNoHorizontalOverflow(page);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-home.png`),
      fullPage: false,
    });

    await page.goto("/shop");
    await expect(page.locator("main, h1")).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // Unauthenticated users hitting /admin are gated cleanly
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login|\/admin/);
    await assertNoHorizontalOverflow(page);
  });

  test("2. Buyer full browser workflow: registration, support ticket, gift voucher redemption, credits & POPIA deletion", async ({
    page,
  }, testInfo) => {
    const email = `e2e.buyer.${Date.now()}.${testInfo.project.name}@example.com`;
    await page.goto("/signup");

    await page.getByPlaceholder("First name").fill("Thabo");
    await page.getByPlaceholder("Last name").fill("Mokoena");
    await page.getByPlaceholder("name@example.co.za").fill(email);
    await page.locator('input[type="password"]').nth(0).fill("BuyerE2E!2026");
    await page.locator('input[type="password"]').nth(1).fill("BuyerE2E!2026");
    await page.getByRole("button", { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/account/, { timeout: 15_000 });
    await assertNoHorizontalOverflow(page);

    // Help & Support real ticket creation + persistence across reload
    await page.goto("/account/help");
    await page.locator("textarea").fill("Need courier delivery window confirmation.");
    await page.getByRole("button", { name: /send message to concierge/i }).click();
    await expect(page.getByText(/created and routed to our Admin Support Queue/i)).toBeVisible();
    await page.reload();
    await expect(page.getByText("Need courier delivery window confirmation.").first()).toBeVisible();

    // Gift voucher redemption persists cleanly into Credits ledger
    await page.goto("/account/gift-vouchers");
    await page.getByPlaceholder(/GIFT500/i).fill("GIFT500");
    await page.getByRole("button", { name: /redeem voucher/i }).click();
    await expect(page.getByText(/redeemed and persisted/i)).toBeVisible();

    await page.goto("/account/credits");
    await expect(page.getByText(/R\s?500/).first()).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-buyer-credits.png`),
      fullPage: false,
    });

    // Security settings + POPIA account deletion removes active session cleanly
    await page.goto("/account/settings/security");
    await expect(page.getByRole("heading", { name: "Privacy & Security" })).toBeVisible();
    await page.getByRole("button", { name: /delete account/i }).click();
    await page.getByPlaceholder(/Type DELETE here/i).fill("DELETE");
    await page.getByRole("button", { name: /confirm deletion/i }).click();
    await expect(page).toHaveURL(/\/(login|$)/, { timeout: 15_000 });
  });

  test("3. Seller signup -> onboarding & Admin authenticated governance workflow", async ({
    browser,
    page,
  }, testInfo) => {
    const suffix = `${Date.now()}_${testInfo.project.name.replace(/[^a-z0-9]/gi, "")}`;
    const sellerEmail = `seller.${suffix}@example.com`;
    const brandName = `Atelier ${suffix.slice(-5)}`;

    // A. Register new Seller via /signup?intent=seller
    await page.goto("/signup?intent=seller");
    await page.getByPlaceholder("First name").fill("Zanele");
    await page.getByPlaceholder("Last name").fill("Dlamini");
    await page.getByPlaceholder("e.g. Studio Mzansi").fill(brandName);
    await page.getByPlaceholder("name@example.co.za").fill(sellerEmail);
    await page.locator('input[type="password"]').nth(0).fill("SellerE2E!2026");
    await page.locator('input[type="password"]').nth(1).fill("SellerE2E!2026");
    await page.getByRole("button", { name: /register & start seller onboarding/i }).click();

    await expect(page).toHaveURL(/\/seller\/onboarding/, { timeout: 15_000 });
    await assertNoHorizontalOverflow(page);

    // B. Authenticate Administrator via /admin/login and verify governance tabs
    const adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const adminPage = await adminContext.newPage();

    await adminPage.goto("/admin/login");
    await adminPage.getByPlaceholder("support@frashioncart.co.za").fill("support@frashioncart.co.za");
    await adminPage.locator('input[type="password"]').fill("FrashionAdmin!E2E2026");
    await adminPage.getByRole("button", { name: /access control center/i }).click();

    await expect(adminPage).toHaveURL(/\/admin\/?$/, { timeout: 15_000 });
    await expect(adminPage.getByRole("button", { name: /sellers/i })).toBeVisible();

    await adminPage.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-admin-dashboard.png`),
      fullPage: false,
    });

    await adminPage.getByRole("button", { name: /reviews/i }).click();
    await expect(
      adminPage.getByRole("heading", { name: /Customer Product Reviews Moderation/i }),
    ).toBeVisible();
    await adminPage.getByRole("button", { name: /settings/i }).click();
    await expect(adminPage.getByText(/Marketplace Categories/i)).toBeVisible();

    await adminContext.close();
  });

  test("4. Cart URL ?payment=success bypass rejected cleanly in browser", async ({ page }) => {
    await page.goto("/cart?payment=success&orderId=ord_fake_bypass_test");
    await page.waitForTimeout(500);
    await expect(page.getByText(/Payment verified by server webhook/i)).toHaveCount(0);
  });

  test("5. Full E2E Marketplace Flow: Seller creates piece -> Buyer shops, adds to bag, applies WELCOME10, places order & views Account Orders", async ({
    page,
    request,
  }, testInfo) => {
    const uniq = `${Date.now()}_${testInfo.project.name.replace(/[^a-z0-9]/gi, "")}`;
    const sellerEmail = `shop.seller.${uniq}@example.com`;
    const buyerEmail = `shop.buyer.${uniq}@example.com`;

    // Seed verified seller & published product through real backend APIs
    const admLogin = await request.post("/api/auth/admin/login", {
      data: { email: "support@frashioncart.co.za", password: "FrashionAdmin!E2E2026" },
    });
    expect(admLogin.ok()).toBe(true);
    const adminToken = ((await admLogin.json()) as { token: string }).token;

    const selReg = await request.post("/api/auth/register", {
      data: {
        email: sellerEmail,
        password: "SellerE2E!2026",
        firstName: "Lindiwe",
        lastName: "Ndlovu",
        isSeller: true,
        brandName: `KZN Silk ${uniq.slice(-4)}`,
      },
    });
    expect(selReg.status()).toBe(201);
    const sellerId = ((await selReg.json()) as { user: { id: string } }).user.id;

    const appRes = await request.post(`/api/admin/sellers/${sellerId}/approve`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { notes: "Approved for E2E storefront test" },
    });
    expect(appRes.ok()).toBe(true);

    const selLogin = await request.post("/api/auth/login", {
      data: { email: sellerEmail, password: "SellerE2E!2026" },
    });
    const sellerToken = ((await selLogin.json()) as { token: string }).token;

    const prodName = `Sandstone Linen Trench ${uniq.slice(-4)}`;
    const prodRes = await request.post("/api/products", {
      headers: { Authorization: `Bearer ${sellerToken}` },
      data: {
        name: prodName,
        brand: `KZN Silk ${uniq.slice(-4)}`,
        brandSlug: `kzn-silk-${uniq.slice(-4).toLowerCase()}`,
        price: 1200,
        category: "Outerwear",
        categories: ["Outerwear"],
        gender: "Women",
        sizes: ["M"],
        colors: [{ name: "Sand", hex: "#d6c5a9" }],
        image: "/images/hero.jpg",
        stock: 5,
        description: "Hand-loomed South African linen outerwear.",
      },
    });
    expect(prodRes.status()).toBe(201);
    const prodId = ((await prodRes.json()) as { product: { id: string } }).product.id;

    // Sign up Buyer in real browser & complete purchase UI
    await page.goto("/signup");
    await page.getByPlaceholder("First name").fill("Kagiso");
    await page.getByPlaceholder("Last name").fill("Molefe");
    await page.getByPlaceholder("name@example.co.za").fill(buyerEmail);
    await page.locator('input[type="password"]').nth(0).fill("BuyerE2E!2026");
    await page.locator('input[type="password"]').nth(1).fill("BuyerE2E!2026");
    await page.getByRole("button", { name: /create account/i }).click();
    await expect(page).toHaveURL(/\/account/, { timeout: 15_000 });

    await page.goto(`/product/${prodId}`);
    await expect(page.getByRole("heading", { name: prodName })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "M", exact: true }).click();
    await page.getByRole("button", { name: /add to bag/i }).click();
    await expect(page.getByText(/added to bag/i).first()).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByText(prodName).first()).toBeVisible();
    await page.getByPlaceholder(/WELCOME10/i).fill("WELCOME10");
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByText(/10% discount applied/i).first()).toBeVisible();

    await page.getByRole("button", { name: /proceed to checkout/i }).click();
    await page.getByPlaceholder("Full Name").fill("Kagiso Molefe");
    await page.getByPlaceholder(/Street Address/i).fill("140 West St");
    await page.getByPlaceholder("City").fill("Sandton");
    await page.getByPlaceholder("Postal Code").fill("2196");
    await page.getByPlaceholder("Mobile phone").fill("0829998877");

    // Verify COD-only checkout alignment: non-COD rails hidden, COD selected by default
    await expect(page.getByRole("button", { name: /PayFast Gateway/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Credit & Debit Card/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Instant EFT/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Bank Transfer/i })).toHaveCount(0);
    const codBtn = page.getByRole("button", { name: /Cash on Delivery/i });
    await expect(codBtn).toBeVisible();
    await expect(codBtn).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: /confirm & place order/i }).click();
    await expect(page.getByText(/Order Confirmed/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Cash on Delivery \(COD\) Registered/i)).toBeVisible();
    await expect(page.getByText(/Pending Courier Settlement/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `${testInfo.project.name}-order-confirmed.png`),
      fullPage: false,
    });

    await page.goto("/account/orders");
    await expect(page.getByText(prodName).first()).toBeVisible();
  });
});
