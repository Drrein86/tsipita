import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { placeOrder } from "@/lib/orders/place-order";
import { OrderConflictError, transitionOrder } from "@/lib/orders/repo";

import { context, db, payload, resetDatabase } from "../support/db";

beforeEach(resetDatabase);
afterAll(() => db.$disconnect());

const STAFF = { type: "ADMIN" as const, label: "בדיקה" };

describe("placing an order", () => {
  it("saves a cash pickup order with server prices and an item snapshot", async () => {
    const result = await placeOrder(await payload({}, [["schnitzel", "baguette", 2]]), context());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.reference).toMatch(/^TS-\d+$/);
    expect(result.statusUrl).toMatch(/^\/order\/[\w-]{20,}$/);
    expect(result.paymentUrl).toBeNull();

    const order = await db.order.findFirstOrThrow({ include: { items: true, events: true } });
    expect(order.status).toBe("PENDING_CONFIRMATION");
    expect(order.paymentStatus).toBe("UNPAID");
    expect(order.totalAgorot).toBe(10000);
    expect(order.items[0]).toMatchObject({ dishName: "שניצל", quantity: 2, unitPriceAgorot: 5000 });
    expect(order.events.map((event) => event.type)).toContain("CREATED");
  });

  it("enqueues the business WhatsApp notice in the same transaction", async () => {
    await placeOrder(await payload(), context());
    const rows = await db.notificationOutbox.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ channel: "WHATSAPP", audience: "BUSINESS", recipient: "0508882403", status: "PENDING" });
  });

  it("emails the guest a receipt only when they left an email", async () => {
    await placeOrder(await payload({ email: "guest@example.test" }), context());
    const customer = await db.notificationOutbox.findMany({ where: { audience: "CUSTOMER" } });
    expect(customer).toHaveLength(1);
    expect(customer[0]).toMatchObject({ channel: "EMAIL", template: "ORDER_RECEIVED", recipient: "guest@example.test" });
  });

  it("returns the same order when the same submission is retried", async () => {
    const body = await payload();
    const first = await placeOrder(body, context());
    const second = await placeOrder(body, context());
    expect(first.ok && second.ok && first.reference === second.reference).toBe(true);
    expect(await db.order.count()).toBe(1);
  });

  it("creates one order when the same submission arrives twice at once", async () => {
    const body = await payload();
    const results = await Promise.all([placeOrder(body, context()), placeOrder(body, context())]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(await db.order.count()).toBe(1);
    expect(await db.notificationOutbox.count()).toBe(1);
  });

  it("refuses a total that does not match the server price, and saves nothing", async () => {
    const result = await placeOrder(await payload({ expectedTotal: 1 }), context());
    expect(result).toMatchObject({ ok: false, code: "price_changed" });
    expect(await db.order.count()).toBe(0);
  });

  it("ignores any price the browser sends inside the lines", async () => {
    const body = await payload();
    const tampered = { ...body, lines: body.lines.map((line) => ({ ...line, unitPrice: 1, price: 1 })) };
    const result = await placeOrder(tampered, context());
    expect(result.ok).toBe(true);
    const order = await db.order.findFirstOrThrow();
    expect(order.totalAgorot).toBe(4400);
  });

  it("refuses a dish that became unavailable", async () => {
    const body = await payload();
    await db.dish.update({ where: { id: "kebab" }, data: { isAvailable: false } });
    expect(await placeOrder(body, context())).toMatchObject({ ok: false, code: "line_unavailable" });
    expect(await db.order.count()).toBe(0);
  });

  it("refuses orders while ordering is paused", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { acceptingOrders: false, closedMessage: "סגור היום" } });
    expect(await placeOrder(await payload(), context())).toMatchObject({ ok: false, code: "closed", error: "סגור היום" });
  });

  it("refuses orders outside opening hours, judged in Israel time", async () => {
    await db.openingHour.update({ where: { day: 2 }, data: { opens: "12:00", closes: "22:00" } });
    // Tuesday 2027-01-05, 23:00 Israel time.
    const late = context({ now: new Date("2027-01-05T21:00:00Z") });
    expect(await placeOrder(await payload(), late)).toMatchObject({ ok: false, code: "closed" });
    const noon = context({ now: new Date("2027-01-05T10:00:00Z") });
    expect((await placeOrder(await payload(), noon)).ok).toBe(true);
  });

  it("refuses orders on a special closed day", async () => {
    await db.openingHour.updateMany({ data: { opens: "00:00", closes: "23:59" } });
    await db.specialHours.create({ data: { date: new Date("2027-01-05T00:00:00Z"), isClosed: true, label: "חג" } });
    const result = await placeOrder(await payload(), context({ now: new Date("2027-01-05T10:00:00Z") }));
    expect(result).toMatchObject({ ok: false, code: "closed" });
    if (!result.ok) expect(result.error).toContain("חג");
  });

  it("enforces delivery zones, the zone fee and the zone minimum", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { deliveryEnabled: true } });
    await db.deliveryZone.create({ data: { id: "dimona", city: "דימונה", feeAgorot: 1500, minOrderAgorot: 8000 } });
    const address = { city: "דימונה", street: "הרצל", houseNumber: "12", apartment: null, courierNote: null };

    const elsewhere = await placeOrder(await payload({ orderType: "delivery", address: { ...address, city: "ירוחם" } }), context());
    expect(elsewhere).toMatchObject({ ok: false, code: "invalid" });

    const small = await placeOrder(await payload({ orderType: "delivery", address }), context());
    expect(small).toMatchObject({ ok: false, code: "minimum" });

    const body = await payload({ orderType: "delivery", address }, [["kebab", "pita", 2]]);
    const result = await placeOrder({ ...body, expectedTotal: body.expectedTotal + 15 }, context());
    expect(result.ok).toBe(true);
    const order = await db.order.findFirstOrThrow();
    expect(order.deliveryFeeAgorot).toBe(1500);
    expect(order.totalAgorot).toBe(8800 + 1500);
  });

  it("enforces the general minimum on pickup too", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { minOrderAgorot: 5000 } });
    expect(await placeOrder(await payload(), context())).toMatchObject({ ok: false, code: "minimum" });
  });

  it("refuses online payment while it is not set up", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { onlinePaymentEnabled: true } });
    const result = await placeOrder(await payload({ paymentMethod: "online" }), context({ provider: null }));
    expect(result).toMatchObject({ ok: false, code: "payment_unavailable" });
  });

  it("refuses cash when the owner turned it off", async () => {
    await db.businessSettings.update({ where: { id: 1 }, data: { cashEnabled: false, onlinePaymentEnabled: true } });
    expect(await placeOrder(await payload(), context())).toMatchObject({ ok: false, code: "invalid" });
  });

  it("rate-limits repeated orders from one phone", async () => {
    const phone = "0529999999";
    const results = [];
    for (let i = 0; i < 6; i += 1) results.push(await placeOrder(await payload({ phone }), context()));
    expect(results.slice(0, 5).every((result) => result.ok)).toBe(true);
    expect(results[5]).toMatchObject({ ok: false, code: "rate_limited" });
  });

  it("reports a database failure honestly and leaves nothing half-saved", async () => {
    const broken = new Proxy(db, {
      get(target, property, receiver) {
        if (property === "$transaction") {
          return () => Promise.reject(new Error("connection lost"));
        }
        return Reflect.get(target, property, receiver);
      },
    });
    const result = await placeOrder(await payload(), context({ db: broken }));
    expect(result).toMatchObject({ ok: false, code: "server_error" });
    expect(await db.order.count()).toBe(0);
    expect(await db.notificationOutbox.count()).toBe(0);
  });

  it("rejects malformed payloads with field errors", async () => {
    const result = await placeOrder({ ...(await payload()), phone: "12" }, context());
    expect(result).toMatchObject({ ok: false, code: "invalid" });
    if (!result.ok && "fieldErrors" in result) expect(result.fieldErrors?.phone).toBeDefined();
  });
});

describe("order status changes", () => {
  async function newOrder(type: "pickup" | "delivery" = "pickup", extra: Record<string, unknown> = {}) {
    if (type === "delivery") {
      await db.businessSettings.update({ where: { id: 1 }, data: { deliveryEnabled: true } });
      await db.deliveryZone.upsert({ where: { id: "dimona" }, update: {}, create: { id: "dimona", city: "דימונה" } });
    }
    const body = await payload({
      orderType: type,
      address: type === "delivery" ? { city: "דימונה", street: "הרצל", houseNumber: "1" } : null,
      ...extra,
    });
    const result = await placeOrder(body, context());
    if (!result.ok) throw new Error(result.error);
    return db.order.findFirstOrThrow({ where: { number: Number(result.reference.slice(3)) } });
  }

  it("walks a pickup order through to completion with full history", async () => {
    const order = await newOrder();
    for (const to of ["CONFIRMED", "PREPARING", "READY", "COMPLETED"] as const) {
      await transitionOrder(db, { orderId: order.id, to, reason: null, actor: STAFF });
    }
    const done = await db.order.findUniqueOrThrow({ where: { id: order.id }, include: { events: { orderBy: { createdAt: "asc" } } } });
    expect(done.status).toBe("COMPLETED");
    expect(done.completedAt).not.toBeNull();
    expect(done.events.filter((event) => event.type === "STATUS_CHANGED").map((event) => event.toValue)).toEqual([
      "CONFIRMED",
      "PREPARING",
      "READY",
      "COMPLETED",
    ]);
  });

  it("refuses an illegal jump", async () => {
    const order = await newOrder();
    await expect(transitionOrder(db, { orderId: order.id, to: "COMPLETED", reason: null, actor: STAFF })).rejects.toBeInstanceOf(
      OrderConflictError,
    );
  });

  it("two staff pressing the same button at once record one change", async () => {
    const order = await newOrder();
    const results = await Promise.allSettled(
      Array.from({ length: 4 }, () => transitionOrder(db, { orderId: order.id, to: "CONFIRMED", reason: null, actor: STAFF })),
    );
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await db.orderEvent.count({ where: { orderId: order.id, toValue: "CONFIRMED" } })).toBe(1);
  });

  it("delivery orders go out for delivery before completion", async () => {
    const order = await newOrder("delivery");
    for (const to of ["CONFIRMED", "READY", "OUT_FOR_DELIVERY", "COMPLETED"] as const) {
      await transitionOrder(db, { orderId: order.id, to, reason: null, actor: STAFF });
    }
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("COMPLETED");
  });

  it("cancelling requires a reason, records it and tells the guest", async () => {
    const order = await newOrder("pickup", { email: "guest@example.test" });
    await expect(transitionOrder(db, { orderId: order.id, to: "CANCELLED", reason: "", actor: STAFF })).rejects.toThrow();
    await transitionOrder(db, { orderId: order.id, to: "CANCELLED", reason: "נגמר הבשר", actor: STAFF });
    const cancelled = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(cancelled).toMatchObject({ status: "CANCELLED", paymentStatus: "CANCELLED", cancelReason: "נגמר הבשר" });
    expect(await db.notificationOutbox.count({ where: { template: "ORDER_CANCELLED", audience: "CUSTOMER" } })).toBe(1);
  });
});
