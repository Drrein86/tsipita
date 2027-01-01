"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { clientIp } from "@/lib/auth";
import { log } from "@/lib/log";
import { processOutbox } from "@/lib/notifications/worker";
import { placeOrder, type SubmitOrderResult } from "@/lib/orders/place-order";
import { findOrderByToken, toPublicOrder } from "@/lib/orders/repo";
import { getPaymentProvider, getProviderByName } from "@/lib/payments";
import { reconcilePayment, startOnlinePayment } from "@/lib/payments/service";
import { getPrisma, isPreviewDemoMode } from "@/lib/prisma";
import { publicBaseUrl } from "@/lib/site-url";
import type { PublicOrder } from "@/lib/types";

export type { SubmitOrderResult };

/** Places an order. The order is saved before this returns `ok: true` — never sooner. */
export async function submitOrder(payload: unknown): Promise<SubmitOrderResult> {
  if (isPreviewDemoMode()) {
    return {
      ok: false,
      code: "server_error",
      error: "זו תצוגה מקדימה לבדיקה בלבד — ההזמנה לא נשלחה למסעדה.",
    };
  }
  let result: SubmitOrderResult;
  try {
    result = await placeOrder(payload, {
      db: getPrisma(),
      now: new Date(),
      ip: await clientIp(),
      provider: getPaymentProvider(),
      baseUrl: publicBaseUrl(),
    });
  } catch (error) {
    log.error("order.submit_failed", { error: error instanceof Error ? error : String(error) });
    return {
      ok: false,
      code: "server_error",
      error: "לא הצלחנו לשמור את ההזמנה, והיא לא נקלטה. הסל נשמר — אפשר לנסות שוב בעוד רגע.",
    };
  }

  if (result.ok) {
    // Best effort right away; the cron job picks up anything this misses.
    after(async () => {
      try {
        await processOutbox(getPrisma(), { limit: 10 });
      } catch (error) {
        log.error("outbox.after_failed", { error: error instanceof Error ? error : String(error) });
      }
    });
    revalidatePath("/admin", "layout");
  }
  return result;
}

export type OrderStatusResult = { ok: true; order: PublicOrder } | { ok: false };

/** Guest polling on their status page. Pulls payment state from the provider if it's still open. */
export async function refreshOrderStatus(token: string): Promise<OrderStatusResult> {
  const db = getPrisma();
  const found = await findOrderByToken(db, String(token));
  if (!found) return { ok: false };

  if (found.order.status === "PENDING_PAYMENT") {
    const latest = await db.payment.findFirst({
      where: { orderId: found.id },
      orderBy: { createdAt: "desc" },
      select: { provider: true },
    });
    const provider = latest ? getProviderByName(latest.provider) : null;
    if (provider) await reconcilePayment(db, provider, found.id);
    const again = await findOrderByToken(db, String(token));
    if (again) return { ok: true, order: toPublicOrder(again.order) };
  }
  return { ok: true, order: toPublicOrder(found.order) };
}

export type RetryPaymentResult = { ok: true; paymentUrl: string } | { ok: false; error: string };

/**
 * A guest whose card was declined may try again on the same order.
 *
 * The retry is claimed atomically on the order row before a new payment
 * page is created: two concurrent retries (double tap, two tabs) cannot
 * both open a payment page and get charged twice. The loser waits briefly
 * for the winner's payment URL and returns the same page.
 */
export async function retryOrderPayment(token: string): Promise<RetryPaymentResult> {
  const db = getPrisma();
  const provider = getPaymentProvider();
  if (!provider) return { ok: false, error: "תשלום מקוון אינו זמין כרגע" };

  const row = await db.order.findUnique({ where: { publicToken: String(token) } });
  if (
    !row ||
    row.status !== "PENDING_PAYMENT" ||
    !["PENDING", "FAILED", "CANCELLED"].includes(row.paymentStatus)
  ) {
    return { ok: false, error: "לא ניתן לשלם על ההזמנה הזו" };
  }

  const openPaymentUrl = async (): Promise<string | null> => {
    const open = await db.payment.findFirst({
      where: { orderId: row.id, status: "PENDING", paymentUrl: { not: null } },
      orderBy: { createdAt: "desc" },
      select: { paymentUrl: true },
    });
    return open?.paymentUrl ?? null;
  };

  const existing = await openPaymentUrl();
  if (existing) return { ok: true, paymentUrl: existing };

  // Atomic claim. From FAILED/CANCELLED the transition to PENDING is the
  // claim; from a stale PENDING (a previous attempt died before opening a
  // page, with no open payment) an updatedAt compare-and-swap is.
  const staleBefore = new Date(Date.now() - 2 * 60_000);
  const claim =
    row.paymentStatus === "PENDING"
      ? row.updatedAt < staleBefore
        ? await db.order.updateMany({
            where: {
              id: row.id,
              status: "PENDING_PAYMENT",
              paymentStatus: "PENDING",
              updatedAt: row.updatedAt,
              payments: { none: { status: { in: ["CREATED", "PENDING"] } } },
            },
            // Explicit updatedAt: the CAS above must stop matching for the
            // next caller even though paymentStatus itself does not change.
            data: { paymentStatus: "PENDING", updatedAt: new Date() },
          })
        : { count: 0 }
      : await db.order.updateMany({
          where: {
            id: row.id,
            status: "PENDING_PAYMENT",
            paymentStatus: { in: ["FAILED", "CANCELLED"] },
          },
          data: { paymentStatus: "PENDING", updatedAt: new Date() },
        });

  if (claim.count === 0) {
    // Another retry is opening the payment page right now: hand back the
    // same page once it exists instead of opening a second one.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const url = await openPaymentUrl();
      if (url) return { ok: true, paymentUrl: url };
    }
    return { ok: false, error: "התשלום כבר נפתח. אפשר לנסות שוב בעוד רגע." };
  }

  const started = await startOnlinePayment(db, provider, row, publicBaseUrl());
  return started.ok ? { ok: true, paymentUrl: started.paymentUrl } : started;
}
