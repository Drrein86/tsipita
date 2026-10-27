import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { placeOrder } from "@/lib/orders/place-order";
import { transitionOrder } from "@/lib/orders/repo";
import { applyPaymentUpdate, expireAbandonedPayments, refundOrderPayment } from "@/lib/payments/service";
import { signTestPayload, TestPaymentProvider } from "@/lib/payments/test-provider";
import type { ProviderPaymentUpdate } from "@/lib/payments/types";

import { context, db, failingProvider, payload, resetDatabase } from "../support/db";

const provider = new TestPaymentProvider();

beforeEach(async () => {
  await resetDatabase();
  await db.businessSettings.update({ where: { id: 1 }, data: { onlinePaymentEnabled: true } });
});
afterAll(() => db.$disconnect());

async function onlineOrder(extra: Record<string, unknown> = {}) {
  const result = await placeOrder(await payload({ paymentMethod: "online", ...extra }), context({ provider }));
  if (!result.ok) throw new Error(result.error);
  const order = await db.order.findFirstOrThrow({ where: { number: Number(result.reference.slice(3)) } });
  const payment = await db.payment.findFirstOrThrow({ where: { orderId: order.id } });
  return { result, order, payment };
}

function update(payment: { id: string; providerPaymentId: string | null; amountAgorot: number }, overrides: Partial<ProviderPaymentUpdate> = {}): ProviderPaymentUpdate {
  return {
    eventKey: `evt_${Math.random()}`,
    paymentId: payment.id,
    providerPaymentId: payment.providerPaymentId,
    providerTransactionId: "txn_1",
    state: "succeeded",
    amountAgorot: payment.amountAgorot,
    currency: "ILS",
    type: "Charge",
    sanitized: {},
    ...overrides,
  };
}

describe("online payment", () => {
  it("holds the order until the provider confirms payment", async () => {
    const { result, order, payment } = await onlineOrder();
    expect(result.ok && result.paymentUrl).toContain("/api/payments/test/checkout");
    expect(order).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "PENDING", paymentMethod: "ONLINE" });
    expect(payment).toMatchObject({ status: "PENDING", amountAgorot: order.totalAgorot, currency: "ILS" });
    // The kitchen hears nothing about an unpaid order.
    expect(await db.notificationOutbox.count()).toBe(0);
  });

  it("a verified success confirms the order and notifies the business once", async () => {
    const { order, payment } = await onlineOrder();
    const event = update(payment);
    expect(await applyPaymentUpdate(db, provider, event)).toMatchObject({ outcome: "applied" });
    expect(await applyPaymentUpdate(db, provider, event)).toEqual({ outcome: "duplicate" });

    const paid = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(paid).toMatchObject({ status: "PENDING_CONFIRMATION", paymentStatus: "PAID" });
    expect(await db.notificationOutbox.count({ where: { template: "NEW_ORDER" } })).toBe(1);
  });

  it("rejects a success for the wrong amount", async () => {
    const { order, payment } = await onlineOrder();
    const result = await applyPaymentUpdate(db, provider, update(payment, { amountAgorot: payment.amountAgorot - 100 }));
    expect(result).toMatchObject({ outcome: "rejected" });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe("PENDING");
  });

  it("rejects a success in another currency", async () => {
    const { payment } = await onlineOrder();
    expect(await applyPaymentUpdate(db, provider, update(payment, { currency: "USD" }))).toMatchObject({ outcome: "rejected" });
  });

  it("rejects an update for a payment we never created", async () => {
    const { payment } = await onlineOrder();
    const result = await applyPaymentUpdate(db, provider, update({ ...payment, id: "00000000-0000-0000-0000-000000000000" }));
    expect(result).toMatchObject({ outcome: "rejected" });
  });

  it("a decline leaves the order unpaid and out of the kitchen", async () => {
    const { order, payment } = await onlineOrder();
    await applyPaymentUpdate(db, provider, update(payment, { state: "failed" }));
    const failed = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(failed).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "FAILED" });
    expect(await db.notificationOutbox.count()).toBe(0);
  });

  it("a guest who cancels on the payment page is recorded as cancelled, not declined", async () => {
    const { order, payment } = await onlineOrder();
    await applyPaymentUpdate(db, provider, update(payment, { state: "cancelled" }));
    expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({
      status: "PENDING_PAYMENT",
      paymentStatus: "CANCELLED",
    });
    expect((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe("CANCELLED");
  });

  it("a late decline never overrides a success", async () => {
    const { order, payment } = await onlineOrder();
    await applyPaymentUpdate(db, provider, update(payment));
    await applyPaymentUpdate(db, provider, update(payment, { state: "failed" }));
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe("PAID");
  });

  it("money for a cancelled order is flagged for refund and the business is alerted", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { notificationEmail: "owner@example.test" } });
    const { order, payment } = await onlineOrder();
    await transitionOrder(db, { orderId: order.id, to: "CANCELLED", reason: "בדיקה", actor: { type: "ADMIN" } });
    await applyPaymentUpdate(db, provider, update(payment));
    const row = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(row).toMatchObject({ status: "CANCELLED", paymentStatus: "REFUND_PENDING" });
    expect(await db.notificationOutbox.count({ where: { template: "DELIVERY_ALERT" } })).toBe(1);
  });

  it("a provider outage keeps the order as unpaid and says so", async () => {
    const result = await placeOrder(await payload({ paymentMethod: "online" }), context({ provider: failingProvider }));
    expect(result.ok && result.paymentUrl).toBeNull();
    const order = await db.order.findFirstOrThrow();
    expect(order).toMatchObject({ status: "PENDING_PAYMENT", paymentStatus: "FAILED" });
  });

  it("abandoned payments are cancelled by the cleanup job", async () => {
    const { order } = await onlineOrder();
    await db.order.update({ where: { id: order.id }, data: { createdAt: new Date(Date.now() - 2 * 60 * 60_000) } });
    expect(await expireAbandonedPayments(db, 60)).toBe(1);
    expect(await db.order.findUniqueOrThrow({ where: { id: order.id } })).toMatchObject({ status: "CANCELLED", paymentStatus: "CANCELLED" });
  });

  it("refunds a paid order through the provider and records it", async () => {
    const { order, payment } = await onlineOrder({ email: "guest@example.test" });
    await applyPaymentUpdate(db, provider, update(payment));
    const outcome = await refundOrderPayment(db, provider, order.id, { type: "ADMIN", label: "מנהל" });
    expect(outcome).toEqual({ ok: true });
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).paymentStatus).toBe("REFUNDED");
    expect(await db.notificationOutbox.count({ where: { template: "ORDER_REFUNDED" } })).toBe(1);
  });
});

describe("webhook signatures", () => {
  it("accepts only a body signed with the shared secret", () => {
    const body = JSON.stringify({ eventId: "e1", state: "succeeded" });
    const good = new Headers({ "x-test-signature": signTestPayload(body) });
    expect(provider.verifyWebhook(body, good)).toBe(true);
    expect(provider.verifyWebhook(body.replace("e1", "e2"), good)).toBe(false);
    expect(provider.verifyWebhook(body, new Headers())).toBe(false);
    expect(provider.verifyWebhook(body, new Headers({ "x-test-signature": "AAAA" }))).toBe(false);
  });
});
