/**
 * Browser test for the admin panel: logging in with the real password, editing
 * the menu and settings, and confirming the change reaches the public site.
 *
 *   node --env-file=.env.local scripts/e2e-admin.mjs [baseUrl]
 */

import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const password = process.env.ADMIN_PASSWORD;
const shotDir = "screenshots";
mkdirSync(shotDir, { recursive: true });

if (!password) {
  console.log("FAIL  ADMIN_PASSWORD is not set in the environment");
  process.exit(1);
}

let failures = 0;
const pageErrors = [];

function check(name, condition, detail) {
  if (condition) {
    console.log(`ok    ${name}`);
  } else {
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    failures += 1;
  }
}

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  locale: "he-IL",
});
const page = await context.newPage();
page.on("pageerror", (error) => pageErrors.push(String(error)));
page.on("console", (message) => {
  if (message.type() !== "error") return;
  const text = message.text();
  // Playwright's autofill injects a caret-color style that React reports as a
  // hydration mismatch. It is not an application error.
  if (text.includes("hydrated") || text.includes("caret-color")) return;
  pageErrors.push(text);
});

/* ---- Login ---- */

await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
check("unauthenticated visit lands on login", page.url().includes("/admin/login"));
await page.screenshot({ path: `${shotDir}/admin-login.png` });

await page.locator("#password").fill("definitely-not-the-password");
await page.getByRole("button", { name: "כניסה" }).click();
await page.waitForTimeout(1500);
check(
  "a wrong password is refused",
  (await page.getByText("סיסמה שגויה").count()) > 0 &&
    page.url().includes("/admin/login"),
);

await page.locator("#password").fill(password);
await page.getByRole("button", { name: "כניסה" }).click();
await page.waitForURL("**/admin", { timeout: 20000 });
check("the right password opens the panel", !page.url().includes("login"));
await page.screenshot({ path: `${shotDir}/admin-dashboard.png`, fullPage: true });

/* ---- Orders placed from the site are visible here ---- */

await page.goto(`${base}/admin/orders`, { waitUntil: "networkidle" });
const ordersText = await page.locator("main").innerText();
check("orders from the site appear in the panel", /TS-\d+/.test(ordersText));
await page.screenshot({ path: `${shotDir}/admin-orders.png`, fullPage: true });

const statusSelect = page.locator("main select").first();
if (await statusSelect.count()) {
  await statusSelect.selectOption("preparing");
  await page.waitForTimeout(2000);
  check(
    "an order status can be changed",
    (await page.locator("main").innerText()).includes("בהכנה"),
  );
}

/* ---- Editing a price in the admin changes the public menu ---- */

await page.goto(`${base}/admin/meals`, { waitUntil: "networkidle" });
check(
  "meals screen lists the classic meal",
  (await page.locator("main").innerText()).includes("ארוחה"),
);
await page.goto(`${base}/admin/addons`, { waitUntil: "networkidle" });
check(
  "option groups are editable",
  (await page.locator("main").innerText()).includes("ירקות וסלטים"),
);

await page.goto(`${base}/admin/menu`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${shotDir}/admin-menu.png`, fullPage: true });

const sabichRow = page.locator("li", { hasText: "סביח" }).first();
await sabichRow.getByRole("button", { name: "עריכה" }).click();
await page.locator("#dish-name").waitFor();

await page.locator("#variant-price-0").fill("29");
await page.locator("#dish-description").fill("חציל, ביצה וסלטים בפיתה. (בדיקה)");
await page.screenshot({ path: `${shotDir}/admin-dish-editor.png`, fullPage: true });
await page.getByRole("button", { name: "שמירה" }).click();
await page.waitForTimeout(2500);
check(
  "saving a dish reports success",
  (await page.locator("main").innerText()).includes("המנה נשמרה"),
);

const site = await context.newPage();
await site.goto(`${base}/menu`, { waitUntil: "networkidle" });
const sabichCard = site.locator("article", { hasText: "סביח" }).first();
check(
  "the new price is live on the site",
  (await sabichCard.innerText()).includes("29"),
  await sabichCard.innerText(),
);

/* Put it back */
await page.goto(`${base}/admin/menu`, { waitUntil: "networkidle" });
await page.locator("li", { hasText: "סביח" }).first().getByRole("button", { name: "עריכה" }).click();
await page.locator("#variant-price-0").waitFor();
await page.locator("#variant-price-0").fill("27");
await page.locator("#dish-description").fill("חציל, ביצה וסלטים בפיתה.");
await page.getByRole("button", { name: "שמירה" }).click();
await page.waitForTimeout(2500);

await site.goto(`${base}/menu`, { waitUntil: "networkidle" });
check(
  "the price is restored to 27",
  (await site.locator("article", { hasText: "סביח" }).first().innerText()).includes("27"),
);

/* ---- Disabling a dish removes it from the site ---- */

await page.goto(`${base}/admin/menu`, { waitUntil: "networkidle" });
const kebabRow = page.locator("li", { hasText: "קבב" }).first();
await kebabRow.getByRole("button", { name: "פעילה" }).click();
await page.waitForTimeout(2500);

await site.goto(`${base}/menu`, { waitUntil: "networkidle" });
check(
  "a disabled dish disappears from the menu",
  (await site.locator("article", { hasText: /^קבב/ }).count()) === 0,
);

await page.goto(`${base}/admin/menu`, { waitUntil: "networkidle" });
await page.locator("li", { hasText: "קבב" }).first().getByRole("button", { name: "מושבתת" }).click();
await page.waitForTimeout(2500);
await site.goto(`${base}/menu`, { waitUntil: "networkidle" });
check(
  "re-enabling brings the dish back",
  (await site.locator("article", { hasText: "קבב" }).count()) > 0,
);

/* ---- Settings drive what the public site shows ---- */

await page.goto(`${base}/admin/settings`, { waitUntil: "networkidle" });
await page.screenshot({ path: `${shotDir}/admin-settings.png`, fullPage: true });

await page.locator("#phone").fill("08-6543210");
await page.locator("#street").fill("רחוב הבדיקה 1");
await page.locator("#city").fill("דימונה");
await page.locator("#opens-0").fill("12:00");
await page.locator("#closes-0").fill("23:00");
await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
await page.waitForTimeout(2500);
check(
  "settings report success",
  (await page.locator("main").innerText()).includes("ההגדרות נשמרו"),
);

await site.goto(`${base}/`, { waitUntil: "networkidle" });
const locationText = await site.locator("#location").innerText();
check("the address shows up on the site", locationText.includes("רחוב הבדיקה 1"));
check("opening hours show up on the site", locationText.includes("12:00"));
check(
  "the placeholder notice is gone once details exist",
  !locationText.includes("לא הצגנו פרטים שלא אומתו"),
);

const schema = await site.locator('script[type="application/ld+json"]').innerText();
check(
  "structured data now carries the phone and hours",
  schema.includes("08-6543210") && schema.includes("openingHoursSpecification"),
);
await site.screenshot({ path: `${shotDir}/desktop-location.png`, fullPage: false });

/* A bad phone must be refused */
await page.locator("#phone").fill("12");
await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
await page.waitForTimeout(2000);
check(
  "an invalid phone is refused",
  (await page.locator("main").innerText()).includes("מספר טלפון לא תקין"),
);

/* Clear the test details again so nothing unverified is left on the site */
await page.reload({ waitUntil: "networkidle" });
await page.locator("#phone").fill("");
await page.locator("#street").fill("");
await page.locator("#city").fill("");
await page.getByRole("button", { name: "סגור" }).first().click();
await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
await page.waitForTimeout(2500);

await site.goto(`${base}/`, { waitUntil: "networkidle" });
check(
  "clearing the details hides them again",
  (await site.locator("#location").innerText()).includes(
    "לא הצגנו פרטים שלא אומתו",
  ),
);

/* ---- Logout ---- */

await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "התנתקות" }).click();
await page.waitForURL("**/admin/login", { timeout: 20000 });
check("logout returns to the login screen", page.url().includes("/admin/login"));

await page.goto(`${base}/admin/settings`, { waitUntil: "networkidle" });
check("the session is really gone", page.url().includes("/admin/login"));

check("no console or page errors", pageErrors.length === 0, pageErrors.join(" | "));

await browser.close();

console.log(
  failures === 0
    ? "\nAll admin browser checks passed."
    : `\n${failures} admin browser checks failed.`,
);
process.exit(failures === 0 ? 0 : 1);
