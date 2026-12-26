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

/** A guest whose card was declined may try again on the same order. */
export async function retryOrderPayment(token: string): Promise<RetryPaymentResult> {
  const db = getPrisma();
  const provider = getPaymentProvider();
  if (!provider) return { ok: false, error: "תשלום מקוון אינו זמין כרגע" };

  const row = await db.order.findUnique({ where: { publicToken: String(token) } });
  if (!row || row.status !== "PENDING_PAYMENT") {
    return { ok: false, error: "לא ניתן לשלם על ההזמנה הזו" };
  }
  const open = await db.payment.findFirst({
    where: { orderId: row.id, status: "PENDING", paymentUrl: { not: null } },
    orderBy: { createdAt: "desc" },
  });
  if (open?.paymentUrl) return { ok: true, paymentUrl: open.paymentUrl };

  await db.order.updateMany({
    where: { id: row.id, paymentStatus: { in: ["FAILED", "CANCELLED"] } },
    data: { paymentStatus: "PENDING" },
  });
  const started = await startOnlinePayment(db, provider, row, publicBaseUrl());
  return started.ok ? { ok: true, paymentUrl: started.paymentUrl } : started;
}
