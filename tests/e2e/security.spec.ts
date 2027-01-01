import { createHmac, randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import {
  addDish,
  choosePayment,
  createAdmin,
  db,
  expect,
  fillDetails,
  loginAs,
  placeCashOrder,
  setSettings,
  test,
  toReview,
} from "./fixtures";

const TEST_PAYMENT_SECRET = "e2e-local-test-payment-secret";
const CRON_SECRET = "e2e-local-cron-secret-0123456789";

function sign(body: string, secret = TEST_PAYMENT_SECRET) {
  return createHmac("sha256", secret).update(body).digest("base64");
}

async function pendingOnlineOrder(page: Page) {
  await setSettings({ onlinePaymentEnabled: true });
  await addDish(page, "כרובית מטוגנת");
  await page.goto("/checkout");
  await fillDetails(page);
  await choosePayment(page, "online");
  await toReview(page);
  await page.getByTestId("send-order").click();
  await expect(page).toHaveURL(/\/api\/payments\/test\/checkout/);
  const payment = await db.payment.findFirstOrThrow();
  return payment;
}

function webhookBody(payment: { id: string; providerPaymentId: string | null; amountAgorot: number }, overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    eventId: randomUUID(),
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    transactionId: `txn_${payment.providerPaymentId}`,
    state: "succeeded",
    amountAgorot: payment.amountAgorot,
    currency: "ILS",
    ...overrides,
  });
}

test.describe("headers", () => {
  test("pages send a nonce CSP and the standard protections", async ({ request }) => {
    const response = await request.get("/");
    const headers = response.headers();
    const csp = headers["content-security-policy"];
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(headers["permissions-policy"]).toBeTruthy();
    expect(headers["x-powered-by"]).toBeUndefined();

    const nonce = csp.match(/'nonce-([^']+)'/)![1];
    const html = await response.text();
    expect(html).toContain(`nonce="${nonce}"`);
    // A fresh nonce per response.
    const again = (await request.get("/")).headers()["content-security-policy"];
    expect(again).not.toBe(csp);
  });

  test("private areas are never cached or indexed", async ({ request }) => {
    for (const path of ["/admin/login", "/api/cron"]) {
      const headers = (await request.get(path)).headers();
      expect(headers["cache-control"], path).toContain("no-store");
      expect(headers["x-robots-tag"], path).toContain("noindex");
    }
  });
});

test.describe("admin session", () => {
  test("the session cookie is HttpOnly, SameSite=Strict, Secure and host-bound", async ({ page, context }) => {
    await loginAs(page, "OWNER");
    const cookie = (await context.cookies()).find((item) => item.name.includes("tsipita_admin"))!;
    expect(cookie.name).toBe("__Host-tsipita_admin");
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.secure).toBe(true);
    expect(cookie.sameSite).toBe("Strict");
    expect(cookie.path).toBe("/");
    const stored = await db.adminSession.findFirstOrThrow();
    expect(stored).not.toHaveProperty("token");
    expect(JSON.stringify(stored)).not.toContain(cookie.value);
  });

  test("a forged session cookie opens nothing", async ({ request }) => {
    await createAdmin("OWNER");
    const response = await request.get("/admin/orders", {
      headers: { cookie: "__Host-tsipita_admin=forged-token-value-that-is-long-enough" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(response.headers()["location"]).toMatch(/\/admin\/login$/);
  });

  test("a login replayed from another site is rejected", async ({ page, request }) => {
    const email = await createAdmin("OWNER");
    await page.goto("/admin/login");
    await page.getByLabel("מייל").fill(email);
    await page.getByLabel("סיסמה").fill("wrong-password-0");
    const [sent] = await Promise.all([
      page.waitForRequest((item) => item.method() === "POST" && item.url().includes("/api/admin/login")),
      page.getByRole("button", { name: "כניסה" }).click(),
    ]);

    // Same action, correct password, but posted with a foreign Origin (what a CSRF page would send).
    const { "content-length": _length, ...captured } = sent.headers();
    void _length;
    const headers = { ...captured, origin: "https://evil.example" };
    const body = sent.postDataBuffer()!.toString("latin1").replace("wrong-password-0", "letters4and5digits");
    const response = await request.post("/api/admin/login", { headers, data: Buffer.from(body, "latin1"), maxRedirects: 0 });
    expect(response.status()).toBeGreaterThanOrEqual(400);
    expect(response.headers()["set-cookie"] ?? "").not.toContain("tsipita_admin");
    expect(await db.adminSession.count()).toBe(0);

    // The identical request from our own origin does sign in — so it was the origin that was refused.
    const same = await request.post("/api/admin/login", {
      headers: { ...headers, origin: "http://localhost:3100" },
      data: Buffer.from(body, "latin1"),
      maxRedirects: 0,
    });
    expect(same.headers()["set-cookie"] ?? "").toContain("tsipita_admin");
  });
});

test.describe("payment webhook", () => {
  test("a bad signature is refused and changes nothing", async ({ page, request }) => {
    const payment = await pendingOnlineOrder(page);
    const body = webhookBody(payment);
    const response = await request.post("/api/payments/test/webhook", {
      data: body,
      headers: { "content-type": "application/json", "x-test-signature": sign(body, "not-the-secret") },
    });
    expect(response.status()).toBe(401);
    expect(await db.order.findFirstOrThrow()).toMatchObject({ paymentStatus: "PENDING", status: "PENDING_PAYMENT" });
  });

  test("a replayed event is applied once", async ({ page, request }) => {
    const payment = await pendingOnlineOrder(page);
    const body = webhookBody(payment);
    for (let i = 0; i < 3; i++) {
      const response = await request.post("/api/payments/test/webhook", {
        data: body,
        headers: { "content-type": "application/json", "x-test-signature": sign(body) },
      });
      expect(response.status()).toBe(200);
    }
    expect(await db.order.findFirstOrThrow()).toMatchObject({ paymentStatus: "PAID" });
    expect(await db.paymentEvent.count()).toBe(1);
    const paidEvents = await db.orderEvent.count({ where: { type: "PAYMENT_STATUS_CHANGED", toValue: "PAID" } });
    expect(paidEvents).toBe(1);
  });

  test("a signed event with the wrong amount does not mark the order paid", async ({ page, request }) => {
    const payment = await pendingOnlineOrder(page);
    const body = webhookBody(payment, { amountAgorot: 100 });
    await request.post("/api/payments/test/webhook", {
      data: body,
      headers: { "content-type": "application/json", "x-test-signature": sign(body) },
    });
    const order = await db.order.findFirstOrThrow();
    expect(order.paymentStatus).not.toBe("PAID");
    expect(order.status).toBe("PENDING_PAYMENT");
  });

  test("the payment simulator will not redirect to another site", async ({ page, request }) => {
    const payment = await pendingOnlineOrder(page);
    const response = await request.post("/api/payments/test/checkout", {
      form: { pid: payment.id, ppid: payment.providerPaymentId ?? "", amount: String(payment.amountAgorot), ok: "https://evil.example/steal", fail: "https://evil.example/steal", state: "cancelled" },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(303);
    expect(response.headers()["location"]).not.toContain("evil.example");
  });
});

test.describe("other endpoints", () => {
  test("cron refuses calls without the secret and works with it", async ({ request }) => {
    expect((await request.get("/api/cron")).status()).toBe(401);
    expect((await request.get("/api/cron", { headers: { authorization: "Bearer wrong-secret-0123456789" } })).status()).toBe(401);
    const ok = await request.get("/api/cron", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toHaveProperty("outbox");
  });

  test("guest input is shown as text in the admin, never run", async ({ page, browser }) => {
    const payload = '<img src=x onerror="window.__xss=1">';
    const { reference } = await placeCashOrder(page, "מים", { name: payload });
    const admin = await browser.newPage();
    let dialogs = 0;
    admin.on("dialog", (dialog) => {
      dialogs++;
      void dialog.dismiss();
    });
    await loginAs(admin, "OWNER");
    await admin.goto(`/admin/orders?q=${encodeURIComponent(reference)}`);
    const card = admin.getByTestId("admin-order").filter({ hasText: reference });
    await expect(card.getByText(payload, { exact: true })).toBeVisible();
    expect(await admin.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    expect(dialogs).toBe(0);
    await admin.close();
  });

  test("the order status page does not leak other orders by number", async ({ page, request }) => {
    const { number } = await placeCashOrder(page);
    for (const guess of [String(number), `TS-${number}`, (await db.order.findFirstOrThrow()).id]) {
      expect((await request.get(`/order/${guess}`)).status(), guess).toBe(404);
    }
  });
});
