import { addDish, createAdmin, db, dishCard, expect, login, loginAs, placeCashOrder, test } from "./fixtures";

test.describe("admin access", () => {
  test("with no admin user the login page explains how to create one", async ({ page }) => {
    await page.goto("/admin/login");
    await expect(page.locator('p[role="alert"]')).toContainText("npm run admin:create");
    await expect(page.getByLabel("סיסמה")).toHaveCount(0);
  });

  test("the panel is closed to visitors who are not signed in", async ({ page }) => {
    for (const path of ["/admin", "/admin/orders", "/admin/settings", "/admin/menu"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/login$/);
    }
  });

  test("a wrong password is refused, the right one opens the dashboard", async ({ page }) => {
    const email = await createAdmin("OWNER");
    await login(page, email, "wrong-password-1");
    await expect(page.locator('p[role="alert"]')).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login$/);

    await login(page, email);
    await expect(page).toHaveURL(/\/admin\/?$/);
    await expect(page.getByRole("button", { name: "התנתקות" })).toBeVisible();
  });

  test("repeated failures lock the account for a while, even with the right password", async ({ page }) => {
    const email = await createAdmin("OWNER");
    for (let i = 0; i < 5; i++) {
      await login(page, email, `wrong-password-${i}`);
      await expect(page.locator('p[role="alert"]')).toBeVisible();
    }
    await login(page, email);
    await expect(page.locator('p[role="alert"]')).toContainText("יותר מדי ניסיונות");
    await expect(page).toHaveURL(/\/admin\/login$/);
  });

  test("logging out ends the session on the server", async ({ page, context }) => {
    await loginAs(page, "OWNER");
    const cookie = (await context.cookies()).find((item) => item.name.includes("tsipita_admin"));
    expect(cookie).toBeDefined();
    await page.getByRole("button", { name: "התנתקות" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);

    // Re-using the old cookie value must not work.
    await context.addCookies([{ ...cookie!, expires: -1 }]);
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect(await db.adminSession.count({ where: { revokedAt: null } })).toBe(0);
  });

  test("staff cannot reach owner screens", async ({ page }) => {
    await loginAs(page, "STAFF");
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/denied=1/);
    await page.goto("/admin/settings");
    await expect(page).toHaveURL(/denied=1/);
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/orders/);
  });
});

test.describe("order handling", () => {
  test("a new order moves through the kitchen and the guest sees it", async ({ page, browser }) => {
    const { reference, number } = await placeCashOrder(page);
    const statusUrl = page.url();

    const admin = await browser.newPage();
    await loginAs(admin, "MANAGER");
    await admin.goto("/admin/orders");
    const card = admin.getByTestId("admin-order").filter({ hasText: reference });
    await expect(card).toContainText("ממתינה לאישור");

    for (const [button, label] of [
      ["אישור הזמנה", "אושרה"],
      ["התחלת הכנה", "בהכנה"],
      ["מוכנה", "מוכנה"],
    ] as const) {
      const action = card.getByRole("button", { name: button, exact: true });
      await action.click();
      // The ready action's label matches its button. Wait until that button
      // leaves, which only happens after the refreshed board shows the new status.
      await expect(action).toHaveCount(0);
      await expect(card.getByText(label, { exact: true })).toBeVisible();
    }

    await page.goto(statusUrl);
    await expect(page.getByRole("heading", { name: "ההזמנה מוכנה" })).toBeVisible();

    const order = await db.order.findUniqueOrThrow({ where: { number }, include: { events: { orderBy: { createdAt: "asc" } } } });
    const transitions = order.events.filter((event) => event.type === "STATUS_CHANGED").map((event) => event.toValue);
    expect(transitions).toEqual(expect.arrayContaining(["CONFIRMED", "PREPARING", "READY"]));
    expect(order.events.some((event) => event.actorType === "ADMIN")).toBe(true);
    await admin.close();
  });

  test("cancelling requires a reason and records it", async ({ page, browser }) => {
    const { reference, number } = await placeCashOrder(page);
    const admin = await browser.newPage();
    await loginAs(admin, "MANAGER");
    await admin.goto("/admin/orders");
    const card = admin.getByTestId("admin-order").filter({ hasText: reference });
    await card.getByRole("button", { name: "ביטול הזמנה" }).click();
    await expect(card.getByRole("button", { name: "אישור ביטול" })).toBeDisabled();
    await card.getByLabel(/סיבת הביטול/).fill("הלקוח ביקש לבטל");
    await card.getByRole("button", { name: "אישור ביטול" }).click();

    await expect.poll(async () => (await db.order.findUniqueOrThrow({ where: { number } })).status).toBe("CANCELLED");
    expect((await db.order.findUniqueOrThrow({ where: { number } })).cancelReason).toBe("הלקוח ביקש לבטל");
    await admin.close();
  });

  test("cash is marked as collected only after confirmation", async ({ page, browser }) => {
    const { reference, number } = await placeCashOrder(page);
    const admin = await browser.newPage();
    await loginAs(admin, "MANAGER");
    await admin.goto(`/admin/orders?q=${encodeURIComponent(reference)}`);
    const card = admin.getByTestId("admin-order").filter({ hasText: reference });
    admin.once("dialog", (dialog) => dialog.accept());
    await card.getByRole("button", { name: "סימון כשולם" }).click();
    await expect.poll(async () => (await db.order.findUniqueOrThrow({ where: { number } })).paymentStatus).toBe("PAID");
    await admin.close();
  });

  test("search finds an order by phone and filters by status", async ({ page, browser }) => {
    const first = await placeCashOrder(page, "מים", { phone: "0541111111" });
    await placeCashOrder(page, "סודה", { phone: "0542222222" });
    const admin = await browser.newPage();
    await loginAs(admin, "STAFF");

    await admin.goto("/admin/orders?q=0541111111&status=all");
    await expect(admin.getByTestId("admin-order")).toHaveCount(1);
    await expect(admin.getByTestId("admin-order")).toContainText(first.reference);

    await admin.goto("/admin/orders?status=CANCELLED");
    await expect(admin.getByTestId("admin-order")).toHaveCount(0);
    await admin.close();
  });

  test("notifications without credentials wait for setup and resend keeps them safe", async ({ page, browser }) => {
    const { number } = await placeCashOrder(page);
    const order = await db.order.findUniqueOrThrow({ where: { number } });
    // Unconfigured channels wait in PENDING with a long backoff, not final.
    await expect
      .poll(async () =>
        db.notificationOutbox.count({
          where: { orderId: order.id, status: "PENDING", lastError: { startsWith: "ממתין להגדרה" } },
        }),
      )
      .toBeGreaterThan(0);
    expect(await db.notificationOutbox.count({ where: { orderId: order.id, status: "SENT" } })).toBe(0);

    const admin = await browser.newPage();
    await loginAs(admin, "OWNER");
    await admin.goto("/admin/notifications");
    await expect(admin.getByText("ממתין להגדרה").first()).toBeVisible();
    await admin.getByRole("button", { name: "שליחה חוזרת" }).first().click();
    await expect(admin.getByRole("status").first()).toBeVisible();
    expect(await db.notificationOutbox.count({ where: { status: "SENT" } })).toBe(0);
    await admin.close();
  });
});

test.describe("menu and settings", () => {
  test("disabling a dish in the admin marks it sold out on the menu", async ({ page }) => {
    await loginAs(page, "MANAGER");
    await page.goto("/admin/menu");
    const row = page.locator("li").filter({ has: page.getByText("כרובית מטוגנת", { exact: true }) });
    await row.getByRole("button", { name: "פעילה" }).click();
    await expect(row.getByRole("button", { name: "מושבתת" })).toBeVisible();
    expect((await db.dish.findUniqueOrThrow({ where: { id: "fried-cauliflower" } })).isAvailable).toBe(false);

    await page.goto("/menu");
    await expect(dishCard(page, "כרובית מטוגנת").getByText("אזל כרגע")).toBeVisible();
    expect(await db.auditLog.count({ where: { action: "dish.sold_out", entityId: "fried-cauliflower" } })).toBe(1);
  });

  test("pausing orders in settings closes checkout and is audited", async ({ page }) => {
    await loginAs(page, "OWNER");
    await page.goto("/admin/settings");
    await page.getByLabel("האתר מקבל הזמנות").uncheck();
    await page.locator("#closedMessage").fill("חוזרים מחר בצהריים");
    await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
    await expect.poll(async () => (await db.businessSettings.findUniqueOrThrow({ where: { id: 1 } })).acceptingOrders).toBe(false);

    expect(await db.auditLog.count({ where: { action: "settings.update", entityType: "BusinessSettings" } })).toBe(1);

    await addDish(page, "מים");
    await page.goto("/checkout");
    await expect(page.getByTestId("ordering-closed")).toContainText("חוזרים מחר בצהריים");
  });

  test("the audit log page lists sign-ins", async ({ page }) => {
    await loginAs(page, "OWNER");
    await page.goto("/admin/audit");
    await expect(page.getByText(/owner@example\.test/).first()).toBeVisible();
  });
});
