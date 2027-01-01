import { Prisma, type PrismaClient } from "@prisma/client";

import { randomUUID } from "node:crypto";

import { enqueueOrderNotifications } from "@/lib/notifications/enqueue";
import { referenceOf, type Actor } from "@/lib/orders/repo";
import type { PaymentProvider, ProviderPaymentUpdate } from "@/lib/payments/types";
import { log } from "@/lib/log";
import { hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

/**
 * Everything that changes money state. The rules:
 *  - only a verified provider message (webhook or server-side lookup) can mark
 *    a payment as paid — never a browser redirect;
 *  - the amount and currency must match what we asked for;
 *  - each provider event is applied once (unique PaymentEvent key);
 *  - order and payment rows change together, conditionally, in one transaction.
 */

export type StartPaymentResult =
  | { ok: true; paymentUrl: string }
  | { ok: false; error: string };

type OrderForPayment = {
  id: string;
  number: number;
  totalAgorot: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  publicToken: string;
};

export async function startOnlinePayment(
  db: PrismaClient,
  provider: PaymentProvider,
  order: OrderForPayment,
  baseUrl: string,
): Promise<StartPaymentResult> {
  const payment = await db.payment.create({
    data: {
      orderId: order.id,
      provider: provider.name,
      amountAgorot: order.totalAgorot,
      currency: "ILS",
      status: "CREATED",
    },
  });

  const items = await db.orderItem.findMany({
    where: { orderId: order.id },
    orderBy: { position: "asc" },
    select: { dishName: true, variantLabel: true, mealName: true, quantity: true, unitPriceAgorot: true },
  });
  const itemsTotal = items.reduce((sum, item) => sum + item.unitPriceAgorot * item.quantity, 0);
  const statusUrl = `${baseUrl}/order/${order.publicToken}`;

  try {
    const created = await provider.createPayment({
      paymentId: payment.id,
      orderReference: referenceOf(order.number),
      amountAgorot: order.totalAgorot,
      currency: "ILS",
      customer: { name: order.customerName, phone: order.customerPhone, email: order.customerEmail },
      // Discounts and delivery fees break a per-item breakdown; send one line then.
      items:
        itemsTotal === order.totalAgorot
          ? items.map((item) => ({
              name: [item.mealName, item.dishName, item.variantLabel].filter(Boolean).join(" · "),
              quantity: item.quantity,
              unitPriceAgorot: item.unitPriceAgorot,
            }))
          : [{ name: `הזמנה ${referenceOf(order.number)}`, quantity: 1, unitPriceAgorot: order.totalAgorot }],
      successUrl: `${statusUrl}?payment=return`,
      failureUrl: `${statusUrl}?payment=failed`,
      cancelUrl: `${statusUrl}?payment=cancelled`,
      callbackUrl: `${baseUrl}/api/payments/${provider.name}/webhook`,
    });
    await db.payment.update({
      where: { id: payment.id },
      data: {
        providerPaymentId: created.providerPaymentId,
        paymentUrl: created.paymentUrl,
        status: "PENDING",
      },
    });
    return { ok: true, paymentUrl: created.paymentUrl };
  } catch (error) {
    log.error("payment.create_failed", {
      orderId: order.id,
      provider: provider.name,
      reason: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", failureReason: "payment page could not be created" },
    });
    await db.order.updateMany({
      where: { id: order.id, paymentStatus: "PENDING" },
      data: { paymentStatus: "FAILED" },
    });
    return { ok: false, error: "לא הצלחנו לפתוח את עמוד התשלום. אפשר לנסות שוב בעוד רגע." };
  }
}

export type ApplyResult =
  | { outcome: "applied"; orderId: string }
  | { outcome: "duplicate" }
  | { outcome: "ignored"; reason: string }
  | { outcome: "rejected"; reason: string };

const PROVIDER_ACTOR: Actor = { type: "PROVIDER" };

/**
 * Marker on a Payment row whose charge succeeded at the provider but is a
 * second charge for an already-paid order. It is deliberately NOT marked
 * SUCCEEDED (the partial unique index allows only one SUCCEEDED per order);
 * the provider transaction id is kept so the refund flow can return exactly
 * this charge.
 */
export const DUPLICATE_CHARGE_REASON = "חיוב כפול — ממתין להחזר";

/** Applies one verified provider update. Safe to call any number of times. */
export async function applyPaymentUpdate(
  db: PrismaClient,
  provider: PaymentProvider,
  update: ProviderPaymentUpdate,
): Promise<ApplyResult> {
  // 1. Replay guard. The unique key makes the second delivery a no-op.
  let eventId: string;
  try {
    const event = await db.paymentEvent.create({
      data: {
        provider: provider.name,
        eventKey: update.eventKey.slice(0, 200),
        type: update.type,
        status: update.state,
        amountAgorot: update.amountAgorot,
        payload: update.sanitized as Prisma.InputJsonValue,
      },
    });
    eventId = event.id;
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
      throw error;
    }
    // Already-seen event. If it was fully processed this is a plain replay.
    // If processedAt is still null the first delivery died mid-flight
    // (deploy, timeout) and this redelivery must finish the job instead of
    // being swallowed — otherwise a paid order can stay unpaid forever.
    const existing = await db.paymentEvent.findUnique({
      where: {
        provider_eventKey: { provider: provider.name, eventKey: update.eventKey.slice(0, 200) },
      },
    });
    if (!existing || existing.processedAt) return { outcome: "duplicate" };
    // Claim the reprocessing atomically. A claim younger than 30s means
    // another worker is probably on it right now; an older one crashed too.
    const claimedByOther =
      existing.error?.startsWith("reprocessing:") &&
      Date.now() - existing.receivedAt.getTime() < 30_000;
    if (claimedByOther) return { outcome: "duplicate" };
    const claim = await db.paymentEvent.updateMany({
      where: { id: existing.id, processedAt: null, error: existing.error },
      data: { error: `reprocessing:${randomUUID()}`, receivedAt: new Date() },
    });
    if (claim.count === 0) return { outcome: "duplicate" };
    eventId = existing.id;
  }

  const finish = async (data: { paymentId?: string; error?: string }) => {
    await db.paymentEvent.update({
      where: { id: eventId },
      data: { paymentId: data.paymentId, error: data.error, processedAt: new Date() },
    });
  };

  // 2. Find our payment. Both ids must agree when both are present.
  const payment = update.paymentId
    ? await db.payment.findUnique({ where: { id: update.paymentId } })
    : update.providerPaymentId
      ? await db.payment.findUnique({
          where: { provider_providerPaymentId: { provider: provider.name, providerPaymentId: update.providerPaymentId } },
        })
      : null;

  if (!payment || payment.provider !== provider.name) {
    await finish({ error: "unknown payment" });
    return { outcome: "rejected", reason: "unknown payment" };
  }
  if (update.providerPaymentId && payment.providerPaymentId && update.providerPaymentId !== payment.providerPaymentId) {
    await finish({ paymentId: payment.id, error: "provider id mismatch" });
    return { outcome: "rejected", reason: "provider id mismatch" };
  }

  if (update.state === "pending") {
    await finish({ paymentId: payment.id });
    return { outcome: "ignored", reason: "still pending" };
  }

  // 3. Amount and currency must be exactly what we asked for.
  if (update.state === "succeeded") {
    if (update.amountAgorot !== payment.amountAgorot || (update.currency ?? "ILS") !== payment.currency) {
      log.error("payment.amount_mismatch", {
        paymentId: payment.id,
        expected: payment.amountAgorot,
        received: update.amountAgorot,
        currency: update.currency,
      });
      await finish({ paymentId: payment.id, error: "amount or currency mismatch" });
      return { outcome: "rejected", reason: "amount mismatch" };
    }
  }

  // 4. Conditional updates in one transaction. The order row is locked
  // first, so two charges succeeding at the same moment are applied one
  // after the other and the second one sees the first.
  const applyInTransaction = () =>
    db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Order" WHERE "id" = ${payment.orderId} FOR UPDATE`;
      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.orderId } });
      const current = await tx.payment.findUniqueOrThrow({ where: { id: payment.id } });

      if (update.state === "succeeded") {
        // Same charge delivered again under a new event key: nothing to do.
        if (current.status === "SUCCEEDED") return;

        const otherSucceeded = await tx.payment.findFirst({
          where: { orderId: order.id, status: "SUCCEEDED", id: { not: payment.id } },
          select: { id: true },
        });
        const alreadyPaid =
          Boolean(otherSucceeded) ||
          order.paymentStatus === "PAID" ||
          order.paymentStatus === "REFUNDED";

        if (alreadyPaid) {
          // A second, distinct charge for an order that is already paid (or
          // already refunded). The money was taken, so record the provider
          // transaction for the refund, flag the order and alert the
          // business — never mark the order PAID again, and never mark this
          // row SUCCEEDED (one SUCCEEDED per order, enforced by index).
          const moved = await tx.payment.updateMany({
            where: { id: payment.id, status: { in: ["CREATED", "PENDING", "FAILED", "CANCELLED"] } },
            data: {
              status: "FAILED",
              failureReason: DUPLICATE_CHARGE_REASON,
              providerTransactionId: update.providerTransactionId,
            },
          });
          if (moved.count === 0) return;
          log.error("payment.duplicate_charge", { orderId: order.id, paymentId: payment.id });
          if (order.paymentStatus !== "REFUND_PENDING") {
            await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUND_PENDING" } });
            await tx.orderEvent.create({
              data: {
                orderId: order.id,
                type: "PAYMENT_STATUS_CHANGED",
                fromValue: order.paymentStatus,
                toValue: "REFUND_PENDING",
                actorType: "PROVIDER",
                actorLabel: provider.label,
                reason: "התקבל חיוב נוסף להזמנה שכבר שולמה — נדרש החזר",
              },
            });
          }
          await enqueueOrderNotifications(tx, order, "DELIVERY_ALERT", undefined, `dup:${payment.id}`);
          return;
        }

        const moved = await tx.payment.updateMany({
          where: { id: payment.id, status: { in: ["CREATED", "PENDING", "FAILED", "CANCELLED"] } },
          data: { status: "SUCCEEDED", providerTransactionId: update.providerTransactionId, failureReason: null },
        });
        if (moved.count === 0) return;

        if (order.status === "CANCELLED") {
          // Money arrived for an order that no longer exists: it must go back.
          await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "REFUND_PENDING" } });
          await tx.orderEvent.create({
            data: {
              orderId: order.id,
              type: "PAYMENT_STATUS_CHANGED",
              fromValue: order.paymentStatus,
              toValue: "REFUND_PENDING",
              actorType: "PROVIDER",
              reason: "תשלום התקבל להזמנה שבוטלה",
            },
          });
          await enqueueOrderNotifications(tx, order, "DELIVERY_ALERT", undefined, `cancelled:${payment.id}`);
          return;
        }

        const confirmed = order.status === "PENDING_PAYMENT";
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: "PAID",
            ...(confirmed ? { status: "PENDING_CONFIRMATION" } : {}),
          },
        });
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: "PAYMENT_STATUS_CHANGED",
            fromValue: order.paymentStatus,
            toValue: "PAID",
            actorType: PROVIDER_ACTOR.type,
            actorLabel: provider.label,
          },
        });
        if (confirmed) {
          await tx.orderEvent.create({
            data: {
              orderId: order.id,
              type: "STATUS_CHANGED",
              fromValue: "PENDING_PAYMENT",
              toValue: "PENDING_CONFIRMATION",
              actorType: "SYSTEM",
              reason: "התשלום אושר",
            },
          });
          await enqueueOrderNotifications(tx, order, "NEW_ORDER");
          await enqueueOrderNotifications(tx, order, "ORDER_RECEIVED");
        }
        return;
      }

      // failed / cancelled — never overrides a success, and never overwrites
      // a duplicate-charge marker.
      if (current.failureReason === DUPLICATE_CHARGE_REASON) return;
      const next = update.state === "cancelled" ? "CANCELLED" : "FAILED";
      const moved = await tx.payment.updateMany({
        where: { id: payment.id, status: { in: ["CREATED", "PENDING"] } },
        data: { status: next, failureReason: update.state },
      });
      if (moved.count === 0) return;
      if (order.paymentStatus === "PENDING") {
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: next } });
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            type: "PAYMENT_STATUS_CHANGED",
            fromValue: "PENDING",
            toValue: next,
            actorType: "PROVIDER",
            actorLabel: provider.label,
            reason: update.state === "cancelled" ? "הלקוח ביטל את התשלום" : "התשלום נדחה",
          },
        });
      }
    });

  try {
    await applyInTransaction();
  } catch (error) {
    // Backstop: the partial unique index rejected a second SUCCEEDED row
    // (a race the order lock should already have serialised). Re-apply;
    // this time the duplicate-charge branch records it for refund.
    if (
      update.state === "succeeded" &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      await applyInTransaction();
    } else {
      throw error;
    }
  }

  await finish({ paymentId: payment.id });
  return { outcome: "applied", orderId: payment.orderId };
}

/** Minimum seconds between provider lookups for the same order. */
export const RECONCILE_THROTTLE_SECONDS = 15;

/**
 * Pulls the payment state from the provider (server to server) and applies it.
 * Used when the guest comes back before the webhook did.
 */
export async function reconcilePayment(
  db: PrismaClient,
  provider: PaymentProvider,
  orderId: string,
): Promise<void> {
  const payment = await db.payment.findFirst({
    where: { orderId, provider: provider.name, status: { in: ["CREATED", "PENDING"] } },
    orderBy: { createdAt: "desc" },
  });
  if (!payment?.providerPaymentId) return;
  try {
    // Guest polling must not turn into a provider lookup per poll: at most
    // one reconcile per order per window, across all instances. The webhook
    // remains the primary path; this is only the fallback.
    const { allowed } = await hitRateLimit(
      db,
      rateLimitKey("payment-reconcile", orderId),
      1,
      RECONCILE_THROTTLE_SECONDS,
    );
    if (!allowed) return;
    const update = await provider.getPaymentStatus(payment.providerPaymentId);
    if (update && update.state !== "pending") {
      await applyPaymentUpdate(db, provider, { ...update, paymentId: payment.id });
    }
  } catch (error) {
    log.warn("payment.reconcile_failed", {
      orderId,
      reason: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
  }
}

export type RefundOutcome = { ok: true } | { ok: false; error: string };

/**
 * Refunds an order's online charge: a recorded duplicate charge first (that
 * is the money that must go back), otherwise the successful payment.
 *
 * The refund is claimed atomically BEFORE the provider is called by
 * reserving the full amount in `refundedAgorot`; a concurrent refund loses
 * the claim and never reaches the provider. On provider failure the claim
 * is released so the admin can retry. A claim left behind by a crashed
 * process (full amount reserved, still not REFUNDED, untouched for
 * REFUND_CLAIM_STALE_MS) is NOT auto re-refunded: the provider may have
 * completed that refund before the crash, and refunding again would pay
 * the guest twice. It needs a manual check in the provider console.
 */
const REFUND_CLAIM_STALE_MS = 10 * 60_000;

export async function refundOrderPayment(
  db: PrismaClient,
  provider: PaymentProvider,
  orderId: string,
  actor: Actor,
): Promise<RefundOutcome> {
  const duplicate = await db.payment.findFirst({
    where: {
      orderId,
      provider: provider.name,
      status: "FAILED",
      failureReason: DUPLICATE_CHARGE_REASON,
      providerTransactionId: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });
  const payment =
    duplicate ??
    (await db.payment.findFirst({
      where: { orderId, provider: provider.name, status: "SUCCEEDED" },
      orderBy: { createdAt: "desc" },
    }));
  if (!payment?.providerTransactionId) {
    return { ok: false, error: "לא נמצא תשלום מקוון שהושלם להזמנה הזו" };
  }
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  if (!["PAID", "REFUND_PENDING"].includes(order.paymentStatus)) {
    return { ok: false, error: "מצב התשלום אינו מאפשר החזר" };
  }

  const staleClaim =
    payment.refundedAgorot >= payment.amountAgorot &&
    Date.now() - payment.updatedAt.getTime() > REFUND_CLAIM_STALE_MS;
  if (staleClaim) {
    return {
      ok: false,
      error:
        "החזר קודם נתקע באמצע וייתכן שכבר בוצע אצל ספק הסליקה. יש לבדוק במסוף הספק לפני החזר נוסף, כדי לא להחזיר פעמיים.",
    };
  }
  const refundable = payment.amountAgorot - payment.refundedAgorot;
  if (refundable <= 0) {
    return { ok: false, error: "החזר כבר בוצע או נמצא בתהליך עבור ההזמנה הזו" };
  }

  // Atomic claim: exactly one caller reserves the amount.
  const claim = await db.payment.updateMany({
    where: {
      id: payment.id,
      status: payment.status,
      refundedAgorot: payment.refundedAgorot,
    },
    data: { refundedAgorot: payment.amountAgorot },
  });
  if (claim.count === 0) {
    return { ok: false, error: "החזר כבר נמצא בתהליך עבור ההזמנה הזו" };
  }
  await db.order.updateMany({
    where: { id: orderId, paymentStatus: "PAID" },
    data: { paymentStatus: "REFUND_PENDING" },
  });

  let result;
  try {
    result = await provider.refundPayment(payment.providerTransactionId, refundable);
  } catch (error) {
    result = { ok: false as const, error: error instanceof Error ? error.message : "refund failed" };
  }
  if (!result.ok) {
    log.error("payment.refund_failed", { orderId, reason: result.error.slice(0, 200) });
    // Release the claim so the refund can be retried; the order stays
    // REFUND_PENDING so it remains visible as needing a refund.
    await db.payment.updateMany({
      where: { id: payment.id, status: payment.status, refundedAgorot: payment.amountAgorot },
      data: { refundedAgorot: payment.refundedAgorot },
    });
    return { ok: false, error: "ההחזר נדחה אצל ספק הסליקה. יש לבדוק במסוף הספק." };
  }

  await db.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED", refundedAgorot: payment.amountAgorot },
    });
    // Returning a duplicate charge leaves the original payment in place:
    // the order is simply PAID again. Returning the real charge refunds it.
    const otherSucceeded = duplicate
      ? await tx.payment.findFirst({
          where: { orderId, status: "SUCCEEDED", id: { not: payment.id } },
          select: { id: true },
        })
      : null;
    const nextStatus =
      duplicate && otherSucceeded && order.status !== "CANCELLED" ? "PAID" : "REFUNDED";
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: nextStatus } });
    await tx.orderEvent.create({
      data: {
        orderId,
        type: "PAYMENT_STATUS_CHANGED",
        fromValue: "REFUND_PENDING",
        toValue: nextStatus,
        actorType: actor.type,
        actorId: actor.id ?? null,
        actorLabel: actor.label ?? null,
        reason: result.reference ? `אסמכתת החזר ${result.reference}` : null,
      },
    });
    await enqueueOrderNotifications(tx, order, "ORDER_REFUNDED", undefined, payment.id);
  });
  return { ok: true };
}

/** Online orders the guest abandoned. Called by the cron job. */
export async function expireAbandonedPayments(db: PrismaClient, olderThanMinutes = 60): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanMinutes * 60_000);
  const stale = await db.order.findMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: cutoff } },
    select: { id: true, paymentStatus: true },
    take: 100,
  });
  let expired = 0;
  for (const order of stale) {
    await db.$transaction(async (tx) => {
      const moved = await tx.order.updateMany({
        where: { id: order.id, status: "PENDING_PAYMENT" },
        data: {
          status: "CANCELLED",
          paymentStatus: order.paymentStatus === "PAID" ? "PAID" : "CANCELLED",
          cancelledAt: new Date(),
          cancelReason: "התשלום לא הושלם",
        },
      });
      if (moved.count === 0) return;
      await tx.payment.updateMany({
        where: { orderId: order.id, status: { in: ["CREATED", "PENDING"] } },
        data: { status: "CANCELLED", failureReason: "expired" },
      });
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          type: "STATUS_CHANGED",
          fromValue: "PENDING_PAYMENT",
          toValue: "CANCELLED",
          actorType: "SYSTEM",
          reason: "התשלום לא הושלם בזמן",
        },
      });
      expired += 1;
    });
  }
  return expired;
}
