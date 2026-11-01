import { expect, test as base, type Page } from "@playwright/test";

import { hashPassword } from "@/lib/auth/password";

import { db, resetDatabase } from "../support/db";

export { db };
export { expect };

export const ADMIN_PASSWORD = "letters4and5digits";

type Fixtures = {
  /** Clean database before every scenario, and no CSP violations or page errors during it. */
  guard: void;
};

export const test = base.extend<Fixtures>({
  guard: [
    async ({ page }, use) => {
      await resetDatabase();
      const problems: string[] = [];
      page.on("console", (message) => {
        const text = message.text();
        if (/Content Security Policy|Refused to (load|execute|apply)/i.test(text)) problems.push(`CSP: ${text}`);
      });
      page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
      await use();
      expect(problems, "no CSP violations or uncaught errors").toEqual([]);
    },
    { auto: true },
  ],
});

/* ------------------------------------------------------------ Customer --- */

export function dishCard(page: Page, name: string) {
  return page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
}

/** Adds a dish through the real menu dialog. Picks the given bread, or the first one when it must be chosen. */
export async function addDish(page: Page, name: string, options: { bread?: string; quantity?: number } = {}) {
  if (!page.url().endsWith("/menu")) await page.goto("/menu");
  await dishCard(page, name).getByRole("button", { name: "הוספה להזמנה" }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect(dialog).toBeVisible();
  const breads = dialog.getByRole("radiogroup", { name: "בחירת לחם" });
  if (await breads.count()) {
    const radio = options.bread ? breads.getByLabel(options.bread) : breads.getByRole("radio").first();
    await radio.check({ force: true });
  }
  for (let i = 1; i < (options.quantity ?? 1); i++) await dialog.getByRole("button", { name: "הוספת כמות" }).click();
  await dialog.getByTestId("dish-submit").click();
  await expect(dialog.getByTestId("dish-submit")).toContainText("נוסף להזמנה");
  const drawer = page.getByRole("dialog", { name: "סל הקניות" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: "סגירה" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
}

export async function fillDetails(page: Page, details: { name?: string; phone?: string; email?: string } = {}) {
  await page.getByLabel("שם מלא").fill(details.name ?? "לקוח בדיקה");
  await page.getByLabel("טלפון").fill(details.phone ?? "0521234567");
  if (details.email) await page.getByLabel(/^מייל/).fill(details.email);
}

export async function choosePayment(page: Page, method: "cash" | "online") {
  const group = page.getByRole("radiogroup", { name: "אמצעי תשלום" });
  await group.getByRole("radio", { name: method === "cash" ? /תשלום בעת הקבלה/ : /אשראי עכשיו/ }).click();
}

export async function toReview(page: Page) {
  await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
  await expect(page.getByRole("heading", { name: "בדיקה אחרונה לפני שליחה" })).toBeVisible();
}

/** Cart with one dish → checkout → review → send. Returns the page on the status screen. */
export async function placeCashOrder(page: Page, dish = "כרובית מטוגנת", details: Parameters<typeof fillDetails>[1] = {}) {
  await addDish(page, dish);
  await page.goto("/checkout");
  await fillDetails(page, details);
  await choosePayment(page, "cash");
  await toReview(page);
  await page.getByTestId("send-order").click();
  await expect(page.getByTestId("order-status")).toBeVisible();
  const reference = (await page.getByTestId("order-reference").innerText()).trim();
  return { reference, number: Number(reference.replace(/\D/g, "")) };
}

/** The confirmation page offers Click-to-Chat; it does not claim the message was sent. */
export async function expectWhatsAppShare(
  page: Page,
  expected: { reference: string; name?: string; phone?: string; fulfillment?: string },
) {
  const link = page.getByTestId("whatsapp-order-share");
  await expect(link).toBeVisible();
  await expect(link).toHaveText(/שליחת ההזמנה בוואטסאפ/);
  await expect(page.getByText(/לחצו שליחה שם/)).toBeVisible();
  await expect(page.getByText(/נשלחה בוואטסאפ/)).toHaveCount(0);

  const href = await link.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/972508882403\?text=/);
  const text = decodeURIComponent(new URL(href ?? "").searchParams.get("text") ?? "");
  expect(href).toContain("%0A");
  expect(text).toContain(expected.reference);
  expect(text).toMatch(/\n/);
  if (expected.name) expect(text).toContain(expected.name);
  if (expected.phone) expect(text).toContain(expected.phone);
  if (expected.fulfillment) expect(text).toContain(expected.fulfillment);
}

/* --------------------------------------------------------------- Admin --- */

export async function createAdmin(role: "OWNER" | "MANAGER" | "STAFF" = "OWNER") {
  const email = `${role.toLowerCase()}@example.test`;
  await db.adminUser.create({
    data: { email, name: `מנהל ${role}`, role, passwordHash: await hashPassword(ADMIN_PASSWORD) },
  });
  return email;
}

export async function login(page: Page, email: string, password = ADMIN_PASSWORD) {
  await page.goto("/admin/login");
  await page.getByLabel("מייל").fill(email);
  await page.getByLabel("סיסמה").fill(password);
  await page.getByRole("button", { name: "כניסה" }).click();
}

export async function loginAs(page: Page, role: "OWNER" | "MANAGER" | "STAFF" = "OWNER") {
  const email = await createAdmin(role);
  await login(page, email);
  await expect(page).toHaveURL(/\/admin\/?$/);
  return email;
}

export async function setSettings(data: Parameters<typeof db.businessSettings.update>[0]["data"]) {
  await db.businessSettings.update({ where: { id: 1 }, data });
}
