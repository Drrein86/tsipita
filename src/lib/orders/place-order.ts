import type { PrismaClient } from "@prisma/client";

import { publicMenuFrom, readMenu, readSettings } from "@/lib/db/menu-repo";
import { orderingState } from "@/lib/hours";
import { log } from "@/lib/log";
import { insertOrder, referenceOf } from "@/lib/orders/repo";
import { startOnlinePayment } from "@/lib/payments/service";
import type { PaymentProvider } from "@/lib/payments/types";
import {
  activePromotion,
  computeTotals,
  effectiveMinimum,
  findZone,
  formatPrice,
  isDeliveryAvailable,
  repriceCart,
} from "@/lib/pricing";
import { hitRateLimit, rateLimitKey } from "@/lib/rate-limit";
import type { CartLine, CartTotals } from "@/lib/types";
import { checkoutSchema } from "@/lib/validation";

export type SubmitOrderResult =
  | {
      ok: true;
      reference: string;
      /** Server-decided order total in shekels (for analytics value). */
      total: number;
      /** Guest's private status page. */
      statusUrl: string;
      /** Present for online payment: send the guest here next. */
      paymentUrl: string | null;
    }
  | {
      ok: false;
      code:
        | "invalid"
        | "closed"
        | "line_unavailable"
        | "minimum"
        | "server_error"
        | "rate_limited"
        | "payment_unavailable";
      error: string;
      fieldErrors?: Record<string, string>;
      lineIndex?: number;
    }
  | {
      ok: false;
      code: "price_changed";
      error: string;
      lines: CartLine[];
      totals: CartTotals;
    };

export type PlaceOrderContext = {
  db: PrismaClient;
  now: Date;
  /** Client address for rate limiting only. Hashed, never stored raw. */
  ip: string;
  provider: PaymentProvider | null;
  baseUrl: string;
};

function normalisedPhone(value: string): string {
  return value.replace(/[^\d]/g, "");
}

/**
 * The single entry point for placing an order. Everything that affects what
 * the guest pays — menu, options, meals, discount, delivery fee, minimum,
 * opening hours, payment method — is decided here from the database. The
 * payload only says *what* was chosen.
 */
export async function placeOrder(payload: unknown, ctx: PlaceOrderContext): Promise<SubmitOrderResult> {
  const parsed = checkoutSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, code: "invalid", error: "יש לתקן את הפרטים המסומנים ולנסות שוב", fieldErrors };
  }
  const input = parsed.data;
  const { db } = ctx;

  // A retry of an order that already went through returns it — before rate limits.
  const existing = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) {
    const pendingPayment = existing.status === "PENDING_PAYMENT"
      ? await db.payment.findFirst({
          where: { orderId: existing.id, status: "PENDING" },
          orderBy: { createdAt: "desc" },
        })
      : null;
    return {
      ok: true,
      reference: referenceOf(existing.number),
      total: existing.totalAgorot / 100,
      statusUrl: `/order/${existing.publicToken}`,
      paymentUrl: pendingPayment?.paymentUrl ?? null,
    };
  }

  const phone = normalisedPhone(input.phone);
  const [ipLimit, phoneLimit] = await Promise.all([
    hitRateLimit(db, rateLimitKey("order-ip", ctx.ip), 10, 600),
    hitRateLimit(db, rateLimitKey("order-phone", phone), 5, 600),
  ]);
  if (!ipLimit.allowed || !phoneLimit.allowed) {
    log.warn("order.rate_limited", { scope: ipLimit.allowed ? "phone" : "ip" });
    return { ok: false, code: "rate_limited", error: "התקבלו יותר מדי ניסיונות. אפשר לנסות שוב בעוד כמה דקות." };
  }

  const [settings, fullMenu] = await Promise.all([readSettings(db), readMenu(db)]);
  const menu = publicMenuFrom(fullMenu);

  const ordering = orderingState(settings, ctx.now);
  if (!ordering.ok) return { ok: false, code: "closed", error: ordering.message };

  let zone = null;
  if (input.orderType === "delivery") {
    if (!isDeliveryAvailable(settings)) {
      return {
        ok: false,
        code: "closed",
        error: settings.pickupEnabled
          ? "משלוחים אינם פעילים כרגע. ניתן להזמין לאיסוף עצמי."
          : "משלוחים אינם פעילים כרגע.",
      };
    }
    zone = findZone(settings, input.address?.city ?? "");
    if (!zone) {
      return {
        ok: false,
        code: "invalid",
        error: "אין משלוחים לעיר שנבחרה",
        fieldErrors: { "address.city": "אין משלוחים לעיר הזו" },
      };
    }
  } else if (!settings.pickupEnabled) {
    return { ok: false, code: "closed", error: "איסוף עצמי אינו זמין כרגע." };
  }

  if (input.paymentMethod === "cash" && !settings.cashEnabled) {
    return {
      ok: false,
      code: "invalid",
      error: "תשלום בעת הקבלה אינו זמין כרגע",
      fieldErrors: { paymentMethod: "תשלום בעת הקבלה אינו זמין" },
    };
  }
  if (input.paymentMethod === "online" && !(settings.onlinePaymentEnabled && ctx.provider)) {
    return {
      ok: false,
      code: "payment_unavailable",
      error: "תשלום מקוון אינו זמין כרגע",
      fieldErrors: { paymentMethod: "תשלום מקוון אינו זמין" },
    };
  }

  const repriced = repriceCart(menu, input.lines);
  if (!repriced.ok) {
    return {
      ok: false,
      code: "line_unavailable",
      error: `${repriced.error}. יש לעדכן את הסל ולנסות שוב.`,
      lineIndex: repriced.index,
    };
  }

  const promotion = activePromotion(menu.promotions);
  const totals = computeTotals(repriced.lines, { promotion, deliveryFee: zone?.fee ?? 0 });

  const minimum = effectiveMinimum(settings, zone);
  if (minimum > 0 && totals.subtotal < minimum) {
    return {
      ok: false,
      code: "minimum",
      error: `המינימום להזמנה ${zone ? `למשלוח ל${zone.city} ` : ""}הוא ${formatPrice(minimum)}`,
    };
  }

  // The guest must see and accept any change before we take the order.
  if (Math.round(totals.total * 100) !== Math.round(input.expectedTotal * 100)) {
    return {
      ok: false,
      code: "price_changed",
      error: `המחירים בתפריט עודכנו. הסכום החדש הוא ${formatPrice(totals.total)}. יש לבדוק ולאשר שוב.`,
      lines: repriced.lines,
      totals,
    };
  }

  let created;
  try {
    created = await insertOrder(db, {
      idempotencyKey: input.idempotencyKey,
      customerName: input.customerName,
      phone,
      email: input.email,
      orderType: input.orderType,
      address: zone && input.address ? { ...input.address, city: zone.city } : null,
      note: input.note,
      lines: repriced.lines,
      totals,
      paymentMethod: input.paymentMethod,
      promotionTitle: promotion?.title ?? null,
      prepTimeMinutes: settings.prepTimeMinutes,
    });
  } catch (error) {
    log.error("order.persist_failed", { error: error instanceof Error ? error : String(error) });
    return {
      ok: false,
      code: "server_error",
      error: "לא הצלחנו לשמור את ההזמנה, והיא לא נקלטה. הסל נשמר — אפשר לנסות שוב בעוד רגע.",
    };
  }

  const { order, publicToken } = created;
  log.info("order.created", { orderId: order.id, method: input.paymentMethod, type: input.orderType });

  let paymentUrl: string | null = null;
  if (input.paymentMethod === "online" && ctx.provider && created.created) {
    const row = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    const started = await startOnlinePayment(db, ctx.provider, row, ctx.baseUrl);
    if (!started.ok) {
      return {
        ok: true,
        reference: order.reference,
        total: totals.total,
        statusUrl: `/order/${publicToken}`,
        paymentUrl: null,
      };
    }
    paymentUrl = started.paymentUrl;
  }

  return { ok: true, reference: order.reference, total: totals.total, statusUrl: `/order/${publicToken}`, paymentUrl };
}
