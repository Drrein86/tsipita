"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";

import { assertAdmin, audit, clientIp, endAdminSession, getAdminUser, startAdminSession } from "@/lib/auth";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { can } from "@/lib/auth/permissions";
import { authenticate, revokeAllSessions } from "@/lib/auth/session-core";
import { log } from "@/lib/log";
import { sendEmail, sendWhatsApp } from "@/lib/notifications/channels";
import { businessEmailRecipient } from "@/lib/notifications/destinations";
import { readNotificationSettings } from "@/lib/notifications/enqueue";
import { renderEmail, whatsappParameters } from "@/lib/notifications/templates";
import { processOutbox, requeueNotification } from "@/lib/notifications/worker";
import { allowedManualPayment } from "@/lib/orders/status";
import { OrderConflictError, setPaymentStatus, toOrder, transitionOrder, type Actor } from "@/lib/orders/repo";
import { getProviderByName } from "@/lib/payments";
import { DUPLICATE_CHARGE_REASON, refundOrderPayment } from "@/lib/payments/service";
import { getPrisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/brand";
import { isReservedSlug } from "@/lib/seo-routes";
import {
  archiveDish,
  deleteCategory,
  deleteMeal,
  deleteOptionGroup,
  deletePromotion,
  deleteReview,
  deleteSpecialHour,
  getMenu,
  getSettings,
  isSlugTaken,
  saveCategory,
  saveDish,
  saveMeal,
  saveOptionGroup,
  savePromotion,
  saveReview,
  saveSpecialHour,
  setDishAvailability,
  updateSettings,
} from "@/lib/store";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/types";
import {
  adminUserSchema,
  categoryFormSchema,
  dishFormSchema,
  loginSchema,
  mealFormSchema,
  notificationSettingsSchema,
  optionGroupFormSchema,
  promotionFormSchema,
  reviewFormSchema,
  settingsFormSchema,
  specialHourSchema,
} from "@/lib/validation";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Partial<Record<string, string>> };

/**
 * Public pages are prerendered and menu/settings/reviews reads are cached
 * under tags (see `src/lib/store.ts`), so every change invalidates both.
 * `{ expire: 0 }` is the Next 16 immediate form: the next read — including
 * the admin screens that share these reads — misses instead of serving
 * stale data while a background refresh runs.
 */
function revalidatePublic() {
  revalidateTag("menu", { expire: 0 });
  revalidateTag("settings", { expire: 0 });
  revalidateTag("reviews", { expire: 0 });
  revalidatePath("/", "layout");
}

function toFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

function invalid(issues: { path: PropertyKey[]; message: string }[]): ActionResult {
  return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: toFieldErrors(issues) };
}

/** Unexpected failures are logged with detail and reported to the user without it. */
async function guarded(action: string, run: () => Promise<ActionResult>): Promise<ActionResult> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof OrderConflictError) return { ok: false, error: error.message };
    log.error("admin.action_failed", { action, error: error instanceof Error ? error : String(error) });
    return { ok: false, error: "הפעולה נכשלה. לא בוצע שינוי — אפשר לנסות שוב." };
  }
}

/* ---------- Session ---------- */

export async function loginAction(_previous: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email") ?? "",
    password: formData.get("password") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "נא להזין מייל וסיסמה" };

  let result;
  try {
    result = await authenticate(getPrisma(), { ...parsed.data, ip: await clientIp() });
  } catch (error) {
    log.error("auth.login_failed", { error: error instanceof Error ? error : String(error) });
    return { ok: false, error: "ההתחברות אינה זמינה כרגע. נסו שוב בעוד רגע." };
  }

  if (!result.ok) {
    log.warn("auth.login_rejected", { reason: result.reason });
    if (result.reason === "rate_limited") {
      return { ok: false, error: "יותר מדי ניסיונות. נא לנסות שוב בעוד 15 דקות." };
    }
    return { ok: false, error: "מייל או סיסמה שגויים" };
  }

  await startAdminSession(result.user.id);
  await audit(result.user, result.bootstrapped ? "auth.bootstrap_owner" : "auth.login", "AdminUser", result.user.id);
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  const user = await getAdminUser();
  if (user) await audit(user, "auth.logout", "AdminUser", user.id);
  await endAdminSession();
  redirect("/admin/login");
}

/* ---------- Menu ---------- */

export async function saveDishAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = dishFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);

  return guarded("dish.save", async () => {
    const data = parsed.data;
    const menu = await getMenu();
    const existing = data.id ? menu.dishes.find((dish) => dish.id === data.id) : undefined;
    const id = existing?.id ?? `dish-${randomUUID().slice(0, 8)}`;
    const slug = data.slug || existing?.slug || id;
    if (isReservedSlug(slug, id) || (await isSlugTaken(slug, id))) {
      return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { slug: "הכתובת כבר בשימוש במנה אחרת" } };
    }

    await saveDish({
      id,
      slug,
      name: data.name,
      description: data.description,
      categoryId: data.categoryId,
      variants: data.variants,
      optionGroupIds: data.optionGroupIds,
      imageUrl: data.imageUrl === "" ? null : data.imageUrl,
      badges: data.badges,
      isAvailable: data.isAvailable,
      sortOrder: data.sortOrder,
    });
    await audit(auth.user, existing ? "dish.update" : "dish.create", "Dish", id, {
      name: data.name,
      prices: data.variants.map((variant) => variant.price),
    });
    revalidatePublic();
    revalidatePath("/admin/menu");
    return { ok: true, message: "המנה נשמרה" };
  });
}

/** Removes the dish from the menu. Past orders keep their own copy of it. */
export async function archiveDishAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("dish.archive", async () => {
    await archiveDish(String(id));
    await audit(auth.user, "dish.archive", "Dish", String(id));
    revalidatePublic();
    revalidatePath("/admin/menu");
    return { ok: true, message: "המנה הוסרה מהתפריט" };
  });
}

export async function toggleDishAction(id: string, isAvailable: boolean): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("dish.toggle", async () => {
    await setDishAvailability(String(id), Boolean(isAvailable));
    await audit(auth.user, isAvailable ? "dish.available" : "dish.sold_out", "Dish", String(id));
    revalidatePublic();
    revalidatePath("/admin/menu");
    return { ok: true };
  });
}

export async function saveCategoryAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = categoryFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("category.save", async () => {
    await saveCategory(parsed.data);
    await audit(auth.user, "category.save", "Category", parsed.data.id, { name: parsed.data.name });
    revalidatePublic();
    revalidatePath("/admin/menu");
    return { ok: true, message: "הקטגוריה נשמרה" };
  });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("category.delete", async () => {
    const deleted = await deleteCategory(String(id));
    if (!deleted) {
      return { ok: false, error: "אי אפשר למחוק קטגוריה שיש בה מנות. העבירו או הסירו את המנות קודם." };
    }
    await audit(auth.user, "category.delete", "Category", String(id));
    revalidatePublic();
    revalidatePath("/admin/menu");
    return { ok: true, message: "הקטגוריה נמחקה" };
  });
}

export async function saveOptionGroupAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = optionGroupFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("option_group.save", async () => {
    await saveOptionGroup(parsed.data);
    await audit(auth.user, "option_group.save", "OptionGroup", parsed.data.id);
    revalidatePublic();
    revalidatePath("/admin/addons");
    return { ok: true, message: "קבוצת האפשרויות נשמרה" };
  });
}

export async function deleteOptionGroupAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("option_group.delete", async () => {
    await deleteOptionGroup(String(id));
    await audit(auth.user, "option_group.delete", "OptionGroup", String(id));
    revalidatePublic();
    revalidatePath("/admin/addons");
    return { ok: true, message: "הקבוצה נמחקה" };
  });
}

export async function saveMealAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = mealFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("meal.save", async () => {
    await saveMeal(parsed.data);
    await audit(auth.user, "meal.save", "Meal", parsed.data.id, { price: parsed.data.price });
    revalidatePublic();
    revalidatePath("/admin/meals");
    return { ok: true, message: "הארוחה נשמרה" };
  });
}

export async function deleteMealAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("meal.delete", async () => {
    await deleteMeal(String(id));
    await audit(auth.user, "meal.delete", "Meal", String(id));
    revalidatePublic();
    revalidatePath("/admin/meals");
    return { ok: true, message: "הארוחה נמחקה" };
  });
}

export async function savePromotionAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = promotionFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("promotion.save", async () => {
    const data = parsed.data;
    const id = data.id ?? `promo-${randomUUID().slice(0, 8)}`;
    await savePromotion({ id, title: data.title, description: data.description, percentOff: data.percentOff, isActive: data.isActive });
    await audit(auth.user, "promotion.save", "Promotion", id, { percentOff: data.percentOff, isActive: data.isActive });
    revalidatePublic();
    revalidatePath("/admin/promotions");
    return { ok: true, message: "המבצע נשמר" };
  });
}

export async function deletePromotionAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("promotion.delete", async () => {
    await deletePromotion(String(id));
    await audit(auth.user, "promotion.delete", "Promotion", String(id));
    revalidatePublic();
    revalidatePath("/admin/promotions");
    return { ok: true, message: "המבצע נמחק" };
  });
}

export async function saveReviewAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  const parsed = reviewFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("review.save", async () => {
    const review = await saveReview(parsed.data);
    await audit(auth.user, "review.save", "Review", review.id, { isPublished: review.isPublished });
    revalidatePublic();
    revalidatePath("/admin/reviews");
    return { ok: true, message: "הביקורת נשמרה" };
  });
}

export async function deleteReviewAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("review.delete", async () => {
    await deleteReview(String(id));
    await audit(auth.user, "review.delete", "Review", String(id));
    revalidatePublic();
    revalidatePath("/admin/reviews");
    return { ok: true, message: "הביקורת נמחקה" };
  });
}

/* ---------- Settings ---------- */

export async function saveSettingsAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("settings.edit");
  if (!auth.ok) return auth;
  const parsed = settingsFormSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("settings.save", async () => {
    const before = await getSettings();
    await updateSettings(parsed.data);
    await audit(auth.user, "settings.update", "BusinessSettings", "1", {
      acceptingOrders: [before.acceptingOrders, parsed.data.acceptingOrders],
      minOrder: [before.minOrder, parsed.data.minOrder],
      onlinePaymentEnabled: [before.onlinePaymentEnabled, parsed.data.onlinePaymentEnabled],
      cashEnabled: [before.cashEnabled, parsed.data.cashEnabled],
    });
    revalidatePublic();
    revalidatePath("/admin", "layout");
    return { ok: true, message: "ההגדרות נשמרו" };
  });
}

/** The big "stop taking orders now" switch, one click from the dashboard. */
export async function setAcceptingOrdersAction(accepting: boolean): Promise<ActionResult> {
  const auth = await assertAdmin("settings.edit");
  if (!auth.ok) return auth;
  return guarded("settings.accepting", async () => {
    await updateSettings({ acceptingOrders: Boolean(accepting) });
    await audit(auth.user, accepting ? "ordering.resume" : "ordering.pause", "BusinessSettings", "1");
    revalidatePublic();
    revalidatePath("/admin", "layout");
    return { ok: true, message: accepting ? "ההזמנות נפתחו" : "ההזמנות הושהו" };
  });
}

export async function saveSpecialHourAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("settings.edit");
  if (!auth.ok) return auth;
  const parsed = specialHourSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("special_hours.save", async () => {
    await saveSpecialHour(parsed.data);
    await audit(auth.user, "special_hours.save", "SpecialHours", parsed.data.date, {
      isClosed: parsed.data.isClosed,
      opens: parsed.data.opens,
      closes: parsed.data.closes,
    });
    revalidatePublic();
    revalidatePath("/admin/settings");
    return { ok: true, message: "השעות המיוחדות נשמרו" };
  });
}

export async function deleteSpecialHourAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("settings.edit");
  if (!auth.ok) return auth;
  return guarded("special_hours.delete", async () => {
    await deleteSpecialHour(String(id));
    await audit(auth.user, "special_hours.delete", "SpecialHours", String(id));
    revalidatePublic();
    revalidatePath("/admin/settings");
    return { ok: true, message: "נמחק" };
  });
}

/* ---------- Notifications ---------- */

export async function saveNotificationSettingsAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("notifications.manage");
  if (!auth.ok) return auth;
  const parsed = notificationSettingsSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);
  return guarded("notifications.save", async () => {
    await getPrisma().businessSettings.upsert({
      where: { id: 1 },
      create: { id: 1, ...parsed.data },
      update: parsed.data,
    });
    await audit(auth.user, "notifications.update", "BusinessSettings", "1", {
      emailEnabled: parsed.data.emailEnabled,
      whatsappEnabled: parsed.data.whatsappEnabled,
      customerEmailEnabled: parsed.data.customerEmailEnabled,
      customerWhatsappEnabled: parsed.data.customerWhatsappEnabled,
    });
    revalidatePath("/admin/notifications");
    return { ok: true, message: "הגדרות ההתראות נשמרו" };
  });
}

function sampleOrder(): Order {
  return {
    id: "test",
    number: 0,
    reference: "TS-TEST",
    createdAt: new Date().toISOString(),
    status: "PENDING_CONFIRMATION",
    paymentStatus: "UNPAID",
    paymentMethod: "cash",
    customerName: "בדיקת מערכת",
    phone: "0500000000",
    email: null,
    orderType: "pickup",
    address: null,
    note: "הודעת בדיקה מהניהול. אין הזמנת לקוח.",
    lines: [],
    totals: { subtotal: 0, discount: 0, deliveryFee: 0, total: 0, itemCount: 0 },
    promotionTitle: null,
    estimatedReadyAt: null,
    cancelReason: null,
  };
}

/** Sends one test message to the business inbox — never to a customer. */
export async function sendTestNotificationAction(channel: "email" | "whatsapp"): Promise<ActionResult> {
  const auth = await assertAdmin("notifications.manage");
  if (!auth.ok) return auth;
  return guarded("notifications.test", async () => {
    const settings = await readNotificationSettings(getPrisma());
    const site = await getSettings();
    const order = sampleOrder();
    const ownerInbox = businessEmailRecipient(settings);
    const outcome =
      channel === "email"
        ? ownerInbox
          ? await sendEmail(
              ownerInbox,
              renderEmail("NEW_ORDER", order, { businessName: site.businessName, phone: site.phone, siteUrl: SITE_URL }, null),
              `test-${randomUUID()}`,
            )
          : { kind: "permanent" as const, error: "אין כתובת מייל לקבלת הזמנות" }
        : settings.notificationWhatsapp
          ? await sendWhatsApp(settings.notificationWhatsapp, "NEW_ORDER", whatsappParameters("NEW_ORDER", order))
          : { kind: "permanent" as const, error: "אין מספר WhatsApp לקבלת הזמנות" };

    await audit(auth.user, "notifications.test", "Notification", channel, { outcome: outcome.kind });
    if (outcome.kind === "sent") return { ok: true, message: "הודעת הבדיקה נשלחה" };
    if (outcome.kind === "not_configured") return { ok: false, error: `הערוץ ממתין להגדרה: ${outcome.error}` };
    return { ok: false, error: `השליחה נכשלה: ${outcome.error.slice(0, 160)}` };
  });
}

export async function resendNotificationAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("orders.update");
  if (!auth.ok) return auth;
  return guarded("notifications.resend", async () => {
    const db = getPrisma();
    const row = await db.notificationOutbox.findUnique({ where: { id: String(id) }, select: { orderId: true } });
    if (!row || !(await requeueNotification(db, String(id)))) {
      return { ok: false, error: "אפשר לשלוח שוב רק הודעה שנכשלה או ממתינה להגדרה" };
    }
    await audit(auth.user, "notifications.resend", "NotificationOutbox", String(id));
    const summary = await processOutbox(db, { orderId: row.orderId ?? undefined, limit: 10 });
    revalidatePath("/admin", "layout");
    return summary.sent > 0
      ? { ok: true, message: "ההודעה נשלחה" }
      : { ok: true, message: "ההודעה הוכנסה שוב לתור. המצב מתעדכן ברשימה." };
  });
}

/* ---------- Orders ---------- */

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "CANCELLED",
];

function actorOf(user: { id: string; name: string; email: string }): Actor {
  return { type: "ADMIN", id: user.id, label: user.name || user.email };
}

export async function updateOrderStatusAction(id: string, status: string, reason?: string | null): Promise<ActionResult> {
  const auth = await assertAdmin("orders.update");
  if (!auth.ok) return auth;
  if (!ORDER_STATUSES.includes(status as OrderStatus)) return { ok: false, error: "סטטוס לא חוקי" };

  return guarded("order.status", async () => {
    const db = getPrisma();
    const order = await transitionOrder(db, {
      orderId: String(id),
      to: status as OrderStatus,
      reason: typeof reason === "string" ? reason.slice(0, 300) : null,
      actor: actorOf(auth.user),
    });
    await audit(auth.user, "order.status", "Order", order.id, { to: status, reference: order.reference });
    await processOutbox(db, { orderId: order.id, limit: 5 }).catch(() => undefined);
    revalidatePath("/admin", "layout");
    return { ok: true, message: "הסטטוס עודכן" };
  });
}

export async function setOrderPaymentAction(id: string, to: string, reason?: string | null): Promise<ActionResult> {
  const auth = await assertAdmin("orders.update");
  if (!auth.ok) return auth;
  // Recording a manual refund is a refund, not a kitchen update: STAFF
  // (orders.update only) must not be able to mark money as returned.
  if (to === "REFUNDED" && !can(auth.user.role, "orders.refund")) {
    return { ok: false, error: "אין הרשאה לסמן החזר כספי" };
  }
  return guarded("order.payment", async () => {
    const db = getPrisma();
    const row = await db.order.findUnique({ where: { id: String(id) } });
    if (!row) return { ok: false, error: "ההזמנה לא נמצאה" };
    const order = toOrder(row);
    if (!allowedManualPayment(order.paymentStatus, order.paymentMethod).includes(to as PaymentStatus)) {
      return { ok: false, error: "שינוי תשלום כזה אינו מותר בהזמנה הזו" };
    }
    await setPaymentStatus(db, {
      orderId: order.id,
      from: order.paymentStatus,
      to: to as PaymentStatus,
      actor: actorOf(auth.user),
      reason: typeof reason === "string" && reason.trim() ? reason.trim().slice(0, 300) : null,
    });
    await audit(auth.user, "order.payment", "Order", order.id, { from: order.paymentStatus, to });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "מצב התשלום עודכן" };
  });
}

export async function refundOrderAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin("orders.refund");
  if (!auth.ok) return auth;
  return guarded("order.refund", async () => {
    const db = getPrisma();
    const payment = await db.payment.findFirst({
      where: {
        orderId: String(id),
        OR: [
          { status: "SUCCEEDED" },
          { status: "FAILED", failureReason: DUPLICATE_CHARGE_REASON },
        ],
      },
      orderBy: { createdAt: "desc" },
      select: { provider: true },
    });
    if (!payment) return { ok: false, error: "לא נמצא תשלום מקוון שהושלם" };
    const provider = getProviderByName(payment.provider);
    if (!provider) return { ok: false, error: "ספק הסליקה אינו מוגדר כרגע בשרת" };
    const result = await refundOrderPayment(db, provider, String(id), actorOf(auth.user));
    await audit(auth.user, "order.refund", "Order", String(id), { ok: result.ok });
    revalidatePath("/admin", "layout");
    return result.ok ? { ok: true, message: "ההחזר בוצע" } : result;
  });
}

/* ---------- Users ---------- */

export async function saveAdminUserAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin("users.manage");
  if (!auth.ok) return auth;
  const parsed = adminUserSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error.issues);

  return guarded("user.save", async () => {
    const db = getPrisma();
    const data = parsed.data;
    const password = data.password?.trim() ? data.password : null;
    if (password) {
      const problem = passwordProblem(password);
      if (problem) return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { password: problem } };
    }

    if (!data.id) {
      if (!password) return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { password: "נדרשת סיסמה למשתמש חדש" } };
      const taken = await db.adminUser.findUnique({ where: { email: data.email } });
      if (taken) return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { email: "המייל כבר רשום" } };
      const created = await db.adminUser.create({
        data: { email: data.email, name: data.name, role: data.role, isActive: data.isActive, passwordHash: await hashPassword(password) },
      });
      await audit(auth.user, "user.create", "AdminUser", created.id, { email: data.email, role: data.role });
      revalidatePath("/admin/users");
      return { ok: true, message: "המשתמש נוצר" };
    }

    const current = await db.adminUser.findUnique({ where: { id: data.id } });
    if (!current) return { ok: false, error: "המשתמש לא נמצא" };
    const losingOwner = current.role === "OWNER" && (data.role !== "OWNER" || !data.isActive);
    if (losingOwner) {
      const owners = await db.adminUser.count({ where: { role: "OWNER", isActive: true } });
      if (owners <= 1) return { ok: false, error: "חייב להישאר לפחות בעלים פעיל אחד" };
    }
    if (current.email !== data.email) {
      const taken = await db.adminUser.findUnique({ where: { email: data.email } });
      if (taken) return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { email: "המייל כבר רשום" } };
    }

    await db.adminUser.update({
      where: { id: current.id },
      data: {
        email: data.email,
        name: data.name,
        role: data.role,
        isActive: data.isActive,
        ...(password ? { passwordHash: await hashPassword(password) } : {}),
      },
    });
    // Role, password or access changed: existing sessions must sign in again.
    if (password || !data.isActive || current.role !== data.role) await revokeAllSessions(db, current.id);
    await audit(auth.user, "user.update", "AdminUser", current.id, {
      role: [current.role, data.role],
      isActive: [current.isActive, data.isActive],
      passwordChanged: Boolean(password),
    });
    revalidatePath("/admin/users");
    return { ok: true, message: "המשתמש עודכן" };
  });
}

/** Any signed-in admin may change their own password. */
export async function changeOwnPasswordAction(payload: { current: string; next: string }): Promise<ActionResult> {
  const user = await getAdminUser();
  if (!user) return { ok: false, error: "ההרשאה פגה. נא להתחבר מחדש." };
  return guarded("user.password", async () => {
    const db = getPrisma();
    const row = await db.adminUser.findUniqueOrThrow({ where: { id: user.id } });
    if (!(await verifyPassword(String(payload.current ?? ""), row.passwordHash))) {
      return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { current: "הסיסמה הנוכחית שגויה" } };
    }
    const problem = passwordProblem(String(payload.next ?? ""));
    if (problem) return { ok: false, error: "יש לתקן את הפרטים", fieldErrors: { next: problem } };
    await db.adminUser.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(payload.next) } });
    await revokeAllSessions(db, user.id);
    await startAdminSession(user.id);
    await audit(user, "user.password_change", "AdminUser", user.id);
    return { ok: true, message: "הסיסמה עודכנה. התחברויות אחרות נותקו." };
  });
}

/** Owner-approved base menu (Excel) into the live database. No deletions. */
export async function syncMenuFromExcelAction(): Promise<ActionResult> {
  const auth = await assertAdmin("menu.edit");
  if (!auth.ok) return auth;
  return guarded("menu.sync_excel", async () => {
    const { syncMenuFromSeed } = await import("@/lib/db/menu-sync");
    const result = await syncMenuFromSeed(getPrisma());
    await audit(auth.user, "menu.sync_excel", "Menu", "seed", result);
    revalidatePublic();
    revalidatePath("/admin");
    return { ok: true, message: `התפריט סונכרן: ${result.dishes} מנות, ${result.groups} קבוצות אפשרויות` };
  });
}
