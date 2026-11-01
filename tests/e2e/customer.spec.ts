import {
  addDish,
  choosePayment,
  db,
  dishCard,
  expect,
  expectWhatsAppShare,
  fillDetails,
  placeCashOrder,
  setSettings,
  test,
  toReview,
} from "./fixtures";

test.describe("browsing", () => {
  test("home page is Hebrew RTL, branded, and links to the menu", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "he");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page).toHaveTitle(/ציפיתה/);
    await expect(page.getByText("לטעם שלא ציפיתה").first()).toBeVisible();
    await page.getByRole("link", { name: /תפריט/ }).first().click();
    await expect(page).toHaveURL(/\/menu/);
  });

  test("menu search filters dishes, shows an empty state and resets", async ({ page }) => {
    await page.goto("/menu");
    const search = page.getByRole("searchbox", { name: "חיפוש בתפריט" });
    await search.fill("שניצל");
    await expect(dishCard(page, "שניצל")).toBeVisible();
    await expect(dishCard(page, "קבב")).toHaveCount(0);

    await search.fill("פיצה");
    await expect(page.getByText(/לא מצאנו|לא נמצאו/)).toBeVisible();
    await page.getByRole("button", { name: "להציג את כל התפריט" }).click();
    await expect(search).toHaveValue("");
    await expect(dishCard(page, "קבב")).toBeVisible();
  });

  test("search ignores niqqud and the category filter narrows the list", async ({ page }) => {
    const drinks = await db.category.findUniqueOrThrow({ where: { id: "drinks" } });
    await page.goto("/menu");
    await page.getByRole("searchbox", { name: "חיפוש בתפריט" }).fill("סָבִּיח");
    await expect(dishCard(page, "סביח")).toBeVisible();
    await page.getByRole("searchbox", { name: "חיפוש בתפריט" }).fill("");

    const filters = page.getByRole("group", { name: "סינון לפי קטגוריה" });
    await filters.getByRole("button", { name: drinks.name, exact: true }).click();
    await expect(filters.getByRole("button", { name: drinks.name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(dishCard(page, "מים")).toBeVisible();
    await expect(dishCard(page, "שניצל")).toHaveCount(0);
  });

  test("dish page has its own URL, heading and structured data", async ({ page }) => {
    const response = await page.goto("/menu/schnitzel");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("שניצל");
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(jsonLd.join("\n")).toContain("שניצל");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/menu\/schnitzel$/);
  });

  test("an unknown dish URL is a real 404", async ({ page }) => {
    const response = await page.goto("/menu/no-such-dish-here");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "הדף הזה לא קיים" })).toBeVisible();
  });

  test("a sold-out dish is marked and cannot be added", async ({ page }) => {
    await db.dish.update({ where: { id: "fried-cauliflower" }, data: { isAvailable: false } });
    await page.goto("/menu");
    const card = dishCard(page, "כרובית מטוגנת");
    await expect(card.getByText("אזל כרגע")).toBeVisible();
    await expect(card.getByRole("button", { name: "הוספה להזמנה" })).toHaveCount(0);
    await expect(card.getByText("אזל זמנית — נחזור בקרוב")).toBeVisible();
  });

  test("policy pages load and are linked from the footer", async ({ page }) => {
    await page.goto("/");
    const footer = page.locator("footer");
    for (const [name, path] of [
      ["מדיניות פרטיות", "/privacy"],
      ["הצהרת נגישות", "/accessibility"],
      ["תנאי הזמנה", "/terms"],
    ] as const) {
      await expect(footer.getByRole("link", { name })).toHaveAttribute("href", path);
      const response = await page.request.get(path);
      expect(response.status()).toBe(200);
    }
  });

  test("sitemap lists dish pages and robots keeps the admin out", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain("/menu/schnitzel");
    expect(sitemap).toContain("/privacy");
    expect(sitemap).not.toContain("/admin");
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/Disallow: \/admin/);
  });
});

test.describe("cart", () => {
  test("adding a dish, changing quantity and removing it", async ({ page }) => {
    await addDish(page, "כרובית מטוגנת");
    await page.goto("/cart");
    const line = page.getByTestId("cart-line");
    await expect(line).toHaveCount(1);
    await expect(line).toContainText("כרובית מטוגנת");
    await expect(line).toContainText("18");

    await line.getByRole("button", { name: "הוספת כמות של כרובית מטוגנת" }).click();
    await expect(line).toContainText("36");

    await line.getByRole("button", { name: "הסרת כרובית מטוגנת מהסל" }).click();
    await expect(page.getByTestId("cart-line")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "הסל שלך ריק" })).toBeVisible();
  });

  test("a main dish is priced by the chosen bread", async ({ page }) => {
    await addDish(page, "שניצל", { bread: "חלה" });
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line")).toContainText("46");
  });

  test("the cart survives a reload", async ({ page }) => {
    await addDish(page, "מים", { quantity: 2 });
    await page.reload();
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line")).toContainText("מים");
    await expect(page.getByTestId("cart-line")).toContainText("16");
  });
});

test.describe("checkout", () => {
  test("empty details show every error and focus the first field", async ({ page }) => {
    await addDish(page, "מים");
    await page.goto("/checkout");
    await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
    await expect(page.getByTestId("checkout-error")).toContainText("יש להשלים את השדות המסומנים");
    await expect(page.getByLabel("שם מלא")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("טלפון")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("שם מלא")).toBeFocused();
  });

  test("an invalid phone number is rejected before sending", async ({ page }) => {
    await addDish(page, "מים");
    await page.goto("/checkout");
    await fillDetails(page, { phone: "12345" });
    await choosePayment(page, "cash");
    await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
    await expect(page.getByLabel("טלפון")).toHaveAttribute("aria-invalid", "true");
    expect(await db.order.count()).toBe(0);
  });

  test("a cash pickup order is stored, priced by the server and shown with its number", async ({ page }) => {
    const { number, reference } = await placeCashOrder(page, "כרובית מטוגנת", { name: "דנה בדיקה", phone: "0521112233" });
    await expect(page).toHaveURL(/\/order\/[A-Za-z0-9_-]{20,}/);
    await expect(page.getByRole("heading", { name: "ההזמנה התקבלה" })).toBeVisible();
    await expectWhatsAppShare(page, {
      reference,
      name: "דנה בדיקה",
      phone: "0521112233",
      fulfillment: "איסוף עצמי",
    });

    const order = await db.order.findUniqueOrThrow({ where: { number }, include: { items: true, events: true } });
    expect(order).toMatchObject({
      status: "PENDING_CONFIRMATION",
      paymentStatus: "UNPAID",
      paymentMethod: "CASH",
      orderType: "PICKUP",
      customerName: "דנה בדיקה",
      totalAgorot: 1800,
    });
    expect(order.items).toHaveLength(1);
    expect(order.events.length).toBeGreaterThan(0);

    // The cart is emptied only after the server stored the order.
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line")).toHaveCount(0);
  });

  test("double-clicking send creates exactly one order", async ({ page }) => {
    await addDish(page, "מים");
    await page.goto("/checkout");
    await fillDetails(page);
    await choosePayment(page, "cash");
    await toReview(page);
    await page.getByTestId("send-order").dblclick();
    await expect(page.getByTestId("order-status")).toBeVisible();
    expect(await db.order.count()).toBe(1);
  });

  test("a price change while checking out is caught by the server", async ({ page }) => {
    const variant = await db.dishVariant.findFirstOrThrow({ where: { dishId: "fried-cauliflower" } });
    try {
      await addDish(page, "כרובית מטוגנת");
      await page.goto("/checkout");
      await fillDetails(page);
      await choosePayment(page, "cash");
      await toReview(page);

      await db.dishVariant.update({ where: { dishId_id: { dishId: variant.dishId, id: variant.id } }, data: { priceAgorot: 2000 } });
      await page.getByTestId("send-order").click();
      await expect(page.getByRole("status").filter({ hasText: "המחירים בתפריט עודכנו" })).toBeVisible();
      expect(await db.order.count()).toBe(0);

      // The guest sees the new total before confirming again.
      await expect(page.getByTestId("send-order")).toContainText("20");
      await page.getByTestId("send-order").click();
      await expect(page.getByTestId("order-status")).toBeVisible();
      expect((await db.order.findFirstOrThrow()).totalAgorot).toBe(2000);
    } finally {
      await db.dishVariant.update({
        where: { dishId_id: { dishId: variant.dishId, id: variant.id } },
        data: { priceAgorot: variant.priceAgorot },
      });
    }
  });

  test("a dish that sells out after it was added blocks the order", async ({ page }) => {
    await addDish(page, "כרובית מטוגנת");
    await db.dish.update({ where: { id: "fried-cauliflower" }, data: { isAvailable: false } });
    await page.goto("/checkout");
    await expect(page.getByText("לא זמינה").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "להמשך לאישור ההזמנה" })).toBeDisabled();
    expect(await db.order.count()).toBe(0);
  });

  test("when ordering is paused the guest sees why and cannot send", async ({ page }) => {
    await addDish(page, "מים");
    await setSettings({ acceptingOrders: false, closedMessage: "סגורים היום לרגל אירוע פרטי" });
    await page.goto("/checkout");
    await expect(page.getByTestId("ordering-closed")).toContainText("סגורים היום לרגל אירוע פרטי");
    await expect(page.getByRole("button", { name: "להמשך לאישור ההזמנה" })).toBeDisabled();
  });

  test("a closed day from the opening hours stops orders", async ({ page }) => {
    await addDish(page, "מים");
    await db.openingHour.updateMany({ data: { opens: "00:00", closes: "00:01" } });
    await page.goto("/checkout");
    await expect(page.getByTestId("ordering-closed")).toBeVisible();
  });

  test("an order below the minimum cannot be sent", async ({ page }) => {
    await setSettings({ minOrderAgorot: 10_000 });
    await addDish(page, "מים");
    await page.goto("/checkout");
    await expect(page.getByText(/המינימום להזמנה/)).toBeVisible();
    await expect(page.getByRole("button", { name: "להמשך לאישור ההזמנה" })).toBeDisabled();
  });

  test("delivery: city from the zone list, fee added, address required", async ({ page }) => {
    await setSettings({ deliveryEnabled: true });
    await db.deliveryZone.create({ data: { id: "zone-test", city: "עיר בדיקה", feeAgorot: 1500, minOrderAgorot: 0 } });
    await addDish(page, "כרובית מטוגנת");
    await page.goto("/checkout");
    await fillDetails(page);
    await page.getByRole("radio", { name: /משלוח/ }).click();
    await page.getByLabel(/^עיר/).selectOption("עיר בדיקה");
    await expect(page.getByText(/דמי משלוח לעיר בדיקה/)).toBeVisible();
    await choosePayment(page, "cash");

    await page.getByRole("button", { name: "להמשך לאישור ההזמנה" }).click();
    await expect(page.getByLabel(/^רחוב/)).toHaveAttribute("aria-invalid", "true");

    await page.getByLabel(/^רחוב/).fill("הרצל");
    await page.getByLabel(/^מספר בית/).fill("12");
    await toReview(page);
    await page.getByTestId("send-order").click();
    await expect(page.getByTestId("order-status")).toBeVisible();

    const order = await db.order.findFirstOrThrow();
    expect(order).toMatchObject({ orderType: "DELIVERY", deliveryCity: "עיר בדיקה", deliveryFeeAgorot: 1500, totalAgorot: 3300 });
  });

  test("the card form never appears on our site", async ({ page }) => {
    await setSettings({ onlinePaymentEnabled: true });
    await addDish(page, "מים");
    await page.goto("/checkout");
    await choosePayment(page, "online");
    await expect(page.getByText("סביבת בדיקות: תשלום באשראי כאן אינו מחייב כסף אמיתי.")).toBeVisible();
    await expect(page.locator('input[autocomplete^="cc-"], input[name*="card" i], input[name*="cvv" i]')).toHaveCount(0);
  });
});

test.describe("online payment (test double — no real money)", () => {
  async function startOnlineOrder(page: import("@playwright/test").Page) {
    await setSettings({ onlinePaymentEnabled: true });
    await addDish(page, "כרובית מטוגנת");
    await page.goto("/checkout");
    await fillDetails(page);
    await choosePayment(page, "online");
    await toReview(page);
    await page.getByTestId("send-order").click();
    await expect(page).toHaveURL(/\/api\/payments\/test\/checkout/);
  }

  test("approved payment: the order reaches the restaurant as paid", async ({ page }) => {
    await startOnlineOrder(page);
    const pending = await db.order.findFirstOrThrow();
    expect(pending).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "PENDING" });

    await page.getByTestId("pay-approve").click();
    await expect(page.getByTestId("order-status")).toBeVisible();
    await expect(page.getByRole("heading", { name: "ההזמנה התקבלה" })).toBeVisible();
    await expect(page.getByText("שולם").first()).toBeVisible();

    const paid = await db.order.findFirstOrThrow({ include: { payments: true } });
    expect(paid).toMatchObject({ status: "PENDING_CONFIRMATION", paymentStatus: "PAID" });
    expect(paid.payments[0]).toMatchObject({ status: "SUCCEEDED", amountAgorot: 1800 });
  });

  test("declined payment: nothing is sent to the kitchen and the guest can retry", async ({ page }) => {
    await startOnlineOrder(page);
    await page.getByTestId("pay-decline").click();
    await expect(page.getByRole("heading", { name: "התשלום לא הושלם" })).toBeVisible();
    expect(await db.order.findFirstOrThrow()).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "FAILED" });

    await page.getByRole("button", { name: "לנסות לשלם שוב" }).click();
    await expect(page).toHaveURL(/\/api\/payments\/test\/checkout/);
    await page.getByTestId("pay-approve").click();
    await expect(page.getByRole("heading", { name: "ההזמנה התקבלה" })).toBeVisible();
    expect(await db.order.findFirstOrThrow()).toMatchObject({ status: "PENDING_CONFIRMATION", paymentStatus: "PAID" });
    expect(await db.payment.count()).toBe(2);
  });

  test("cancelled payment leaves the order unpaid and unconfirmed", async ({ page }) => {
    await startOnlineOrder(page);
    await page.getByTestId("pay-cancel").click();
    await expect(page.getByText("התשלום בוטל. ההזמנה עדיין לא נשלחה למסעדה.")).toBeVisible();
    await expect(page.getByTestId("whatsapp-order-share")).toHaveCount(0);
    expect(await db.order.findFirstOrThrow()).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "CANCELLED" });
  });
});

test.describe("order status page", () => {
  test("follows the kitchen without a reload", async ({ page }) => {
    const { number } = await placeCashOrder(page);
    await db.order.update({ where: { number }, data: { status: "CONFIRMED" } });
    await expect(page.getByRole("heading", { name: "המסעדה אישרה את ההזמנה" })).toBeVisible({ timeout: 25_000 });
  });

  test("an unknown token is a 404 and is not indexed", async ({ page }) => {
    const response = await page.goto("/order/not-a-real-token-1234567890");
    expect(response?.status()).toBe(404);
    expect(response?.headers()["x-robots-tag"]).toContain("noindex");
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });

  test("menu and checkout fit the screen and an order can be placed", async ({ page }) => {
    await page.goto("/menu");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const { reference } = await placeCashOrder(page, "מים");
    expect(await db.order.count()).toBe(1);
    await expectWhatsAppShare(page, { reference, fulfillment: "איסוף עצמי" });
  });
});
