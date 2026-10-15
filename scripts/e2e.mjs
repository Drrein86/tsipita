/**
 * Browser test for the ordering flow, plus screenshots at desktop and 360px.
 *
 *   node scripts/e2e.mjs [baseUrl]
 *
 * Covers: dish dialog, bread choice, addon pricing, cart drawer, quantity
 * changes, persistence across a reload, checkout validation, a real order
 * submission, and horizontal-overflow checks on mobile.
 */

import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const shotDir = "screenshots";
mkdirSync(shotDir, { recursive: true });

let failures = 0;
const consoleErrors = [];

function check(name, condition, detail) {
  if (condition) {
    console.log(`ok    ${name}`);
  } else {
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    failures += 1;
  }
}

const browser = await chromium.launch();

/* ---------------- Desktop ---------------- */

const desktop = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "he-IL",
});
const page = await desktop.newPage();

page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(String(error)));

await page.goto(`${base}/`, { waitUntil: "networkidle" });

check("home has one h1", (await page.locator("h1").count()) === 1);
check(
  "html is RTL hebrew",
  (await page.locator("html").getAttribute("dir")) === "rtl" &&
    (await page.locator("html").getAttribute("lang")) === "he",
);
check(
  "hero shows the ad headline and slogan",
  (await page.locator("#hero-title").innerText()).includes("ההמבורגר") &&
    (await page.locator("#hero-title").innerText()).includes("שלא יוצא לך מהראש") &&
    (await page.getByText("לטעם שלא ציפיתה").first().isVisible()),
);
check(
  "hero image is loaded",
  await page
    .locator('img[alt="המבורגר על האש"]')
    .evaluate((img) => img.complete && img.naturalWidth > 0),
);
check(
  "prices are not reversed",
  (await page.getByText("42", { exact: false }).count()) > 0,
);

await page.screenshot({
  path: `${shotDir}/desktop-home.png`,
  fullPage: false,
});

/* Header turns sticky/blurred on scroll */
await page.evaluate(() => window.scrollTo(0, 900));
await page.waitForTimeout(700);
check(
  "header gets a blurred background on scroll",
  (await page.locator("header").first().getAttribute("class")).includes(
    "backdrop-blur",
  ),
);
await page.screenshot({ path: `${shotDir}/desktop-menu-section.png` });

/* ---- Dish dialog: bread choice changes the price ---- */

await page.goto(`${base}/menu`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${shotDir}/desktop-menu-page.png` });

await page.getByRole("button", { name: "פרטים והתאמה — שניצל" }).click();
const dialog = page.getByRole("dialog");
await dialog.waitFor({ state: "visible" });

const addButton = dialog.getByRole("button", { name: /הוסף להזמנה/ });
const priceText = async () => (await addButton.innerText()).replace(/\s+/g, " ");

check("dialog opens on the cheapest bread", (await priceText()).includes("42"));

await dialog.getByText("באגט", { exact: true }).click();
await page.waitForTimeout(250);
check("choosing a baguette reprices to 50", (await priceText()).includes("50"));

await dialog.getByRole("button", { name: "הוספת כמות" }).click();
await page.waitForTimeout(250);
check("quantity 2 doubles the price to 100", (await priceText()).includes("100"));

await page.screenshot({ path: `${shotDir}/desktop-dish-dialog.png` });
await addButton.click();

/* The drawer opens by itself after an add */
const drawer = page.getByRole("dialog", { name: "סל הקניות" });
await drawer.waitFor({ state: "visible" });
check("cart drawer opens after adding", await drawer.isVisible());
check("drawer shows the subtotal", (await drawer.innerText()).includes("100"));
await page.screenshot({ path: `${shotDir}/desktop-cart-drawer.png` });

check(
  "cart badge counts 2 items",
  (await page.locator("header button[aria-label*='סל קניות'] span").first().innerText()) ===
    "2",
);

await drawer.getByRole("button", { name: "סגירה" }).click();

/* ---- Addons add their own price ---- */

await page.getByRole("button", { name: "פרטים והתאמה — המבורגר" }).click();
const burger = page.getByRole("dialog");
await burger.waitFor({ state: "visible" });
const burgerAdd = burger.getByRole("button", { name: /הוסף להזמנה/ });
check("burger starts at 54", (await burgerAdd.innerText()).includes("54"));

await burger.getByText("קציצה נוספת", { exact: true }).click();
await burger.getByText("ביצת עין", { exact: true }).click();
await page.waitForTimeout(250);
check(
  "two addons bring the burger to 82",
  (await burgerAdd.innerText()).includes("82"),
);
await burgerAdd.click();
await page.getByRole("dialog", { name: "סל הקניות" }).waitFor({ state: "visible" });

/* ---- Cart page: totals and persistence ---- */

await page.goto(`${base}/cart`, { waitUntil: "networkidle" });
const cartText = async () => page.locator("main").innerText();
check("cart total is 182", (await cartText()).includes("182"), await cartText());

await page.reload({ waitUntil: "networkidle" });
check("cart survives a reload", (await cartText()).includes("182"));
await page.screenshot({ path: `${shotDir}/desktop-cart-page.png`, fullPage: true });

/* Quantity control on the cart page */
await page
  .getByRole("button", { name: "הוספת כמות של המבורגר" })
  .click();
await page.waitForTimeout(400);
check("raising the burger quantity reaches 264", (await cartText()).includes("264"));
await page.getByRole("button", { name: "הסרת המבורגר מהסל" }).click();
await page.waitForTimeout(400);
check("removing the burger leaves 100", (await cartText()).includes("100"));

/* ---- Checkout ---- */

await page.goto(`${base}/checkout`, { waitUntil: "networkidle" });
check(
  "checkout offers pickup only while delivery is off",
  (await page.getByText("כרגע ניתן להזמין לאיסוף עצמי בלבד").isVisible()),
);
check(
  "payment method is described honestly",
  (await page.getByText("תשלום בעת הקבלה").isVisible()),
);

/* Invalid phone must be refused by the server */
await page.locator("#customerName").fill("בודק אוטומטי");
await page.locator("#phone").fill("123");
await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
await page.waitForTimeout(1200);
check(
  "a bad phone number is rejected",
  (await page.getByText("מספר טלפון לא תקין").count()) > 0,
);
await page.screenshot({ path: `${shotDir}/desktop-checkout.png`, fullPage: true });

/* Valid submission */
await page.locator("#phone").fill("050-1234567");
await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
await page.getByRole("heading", { name: "בדיקה אחרונה לפני שליחה" }).waitFor({ state: "visible" });
check(
  "review step shows the order before sending",
  (await page.locator("main").innerText()).includes("בודק אוטומטי"),
);
await page.getByRole("button", { name: /שליחת ההזמנה/ }).click();
await page.waitForURL("**/order/confirmed", { timeout: 20000 });
await page.waitForTimeout(800);

const confirmation = await page.locator("main").innerText();
check("confirmation screen is shown", confirmation.includes("ההזמנה נשלחה"));
check(
  "confirmation shows an order reference",
  /TS-\d+/.test(confirmation),
  confirmation.slice(0, 160),
);
check("confirmation shows the total 100", confirmation.includes("100"));
await page.screenshot({ path: `${shotDir}/desktop-confirmation.png` });

await page.goto(`${base}/cart`, { waitUntil: "networkidle" });
check(
  "cart is emptied after ordering",
  (await page.locator("main").innerText()).includes("הסל שלך ריק"),
);
await page.screenshot({ path: `${shotDir}/desktop-cart-empty.png` });

/* ---- Meal combo, veggie removal, cart edit ---- */

await page.goto(`${base}/menu`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "ארוחה שניצל" }).click();
const mealDialog = page.getByRole("dialog");
await mealDialog.waitFor({ state: "visible" });
await mealDialog.getByText("פיתה", { exact: true }).click();
await page.waitForTimeout(250);
const mealAdd = mealDialog.getByRole("button", { name: /הוסף להזמנה/ });
check(
  "a meal adds fries and a drink without charging them twice",
  (await mealAdd.innerText()).includes("68"),
  await mealAdd.innerText(),
);

await mealDialog.getByRole("button", { name: /בצל — כלול/ }).click();
await page.waitForTimeout(200);
check(
  "removing an included veggie shows in the summary",
  (await mealDialog.innerText()).includes("בלי בצל"),
);

await mealDialog.getByText("בקבוק", { exact: true }).click();
await page.waitForTimeout(250);
check(
  "upgrading the meal drink adds 2 ₪",
  (await mealAdd.innerText()).includes("70"),
  await mealAdd.innerText(),
);

await mealAdd.click();
const mealDrawer = page.getByRole("dialog", { name: "סל הקניות" });
await mealDrawer.waitFor({ state: "visible" });
check(
  "the cart lists the meal parts",
  (await mealDrawer.innerText()).includes("צ'יפס") &&
    (await mealDrawer.innerText()).includes("בקבוק"),
);

await mealDrawer.getByRole("button", { name: "עריכת שניצל" }).click();
await page.getByRole("dialog", { name: "שניצל" }).waitFor({ state: "visible" });
await page.getByRole("dialog", { name: "שניצל" }).getByRole("button", { name: /עדכון המנה/ }).click();
await page.getByRole("dialog", { name: "סל הקניות" }).waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
check(
  "editing a line keeps it as one item",
  (await page.locator("header button[aria-label*='סל קניות'] span").first().innerText()) === "1",
);

await page.evaluate(() => localStorage.removeItem("tsipita.cart.v2"));

/* ---- Keyboard accessibility ---- */

await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.keyboard.press("Tab");
check(
  "first tab stop is the skip link",
  (await page.evaluate(() => document.activeElement?.textContent?.trim())) ===
    "דלג לתוכן הראשי",
);

/* ---------------- Mobile, 360px ---------------- */

const phone = await browser.newContext({
  ...devices["Pixel 5"],
  viewport: { width: 360, height: 780 },
  locale: "he-IL",
});
const mobile = await phone.newPage();
mobile.on("pageerror", (error) => consoleErrors.push(`mobile: ${error}`));

for (const path of ["/", "/menu", "/cart", "/checkout"]) {
  await mobile.goto(`${base}${path}`, { waitUntil: "networkidle" });
  const overflow = await mobile.evaluate(
    () =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  check(`no horizontal overflow at 360px on ${path}`, overflow <= 1, `${overflow}px`);
}

await mobile.goto(`${base}/`, { waitUntil: "networkidle" });
await mobile.screenshot({ path: `${shotDir}/mobile-home.png` });

await mobile.getByRole("button", { name: "פתיחת תפריט ניווט" }).click();
await mobile.waitForTimeout(600);
check(
  "mobile nav opens with dish previews",
  await mobile.getByText("הכי מבוקשים").isVisible(),
);
await mobile.screenshot({ path: `${shotDir}/mobile-nav.png` });

await mobile.keyboard.press("Escape");
await mobile.getByText("הכי מבוקשים").waitFor({ state: "hidden", timeout: 4000 });
check(
  "Escape closes the mobile nav",
  !(await mobile.getByText("הכי מבוקשים").isVisible()),
);

await mobile.goto(`${base}/menu`, { waitUntil: "networkidle" });
await mobile.screenshot({ path: `${shotDir}/mobile-menu.png` });

await mobile.getByRole("button", { name: "פרטים והתאמה — אסאדו" }).click();
await mobile.getByRole("dialog").waitFor({ state: "visible" });
await mobile.waitForTimeout(500);
await mobile.screenshot({ path: `${shotDir}/mobile-dish-dialog.png` });

/* Tap targets should be comfortable on a phone */
const smallTargets = await mobile.evaluate(() => {
  const nodes = [...document.querySelectorAll("button, a[href], input, select")];
  return nodes
    .filter((node) => {
      // A radio or checkbox is tapped through its wrapping label, so measure
      // the label instead of the 16px control.
      const target = node.closest("label") ?? node;
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      // Visually hidden helpers (the skip link) have no finger target.
      if (node.className.toString().includes("sr-only")) return false;
      return rect.height < 36;
    })
    .map((node) => `${node.tagName}:${(node.textContent ?? "").trim().slice(0, 20)}`);
});
check(
  "no tap target under 36px tall",
  smallTargets.length === 0,
  smallTargets.join(", "),
);

check("no console or page errors", consoleErrors.length === 0, consoleErrors.join(" | "));

await browser.close();

console.log(
  failures === 0
    ? `\nAll browser checks passed. Screenshots in ./${shotDir}`
    : `\n${failures} browser checks failed.`,
);
process.exit(failures === 0 ? 0 : 1);
