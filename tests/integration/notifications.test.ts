import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { enqueueOrderNotifications } from "@/lib/notifications/enqueue";
import { processOutbox, requeueNotification, type Senders } from "@/lib/notifications/worker";
import { placeOrder } from "@/lib/orders/place-order";

import { context, db, payload, resetDatabase } from "../support/db";

beforeEach(async () => {
  await resetDatabase();
  await db.businessSettings.update({ where: { id: 1 }, data: { notificationEmail: "owner@example.test" } });
});
afterAll(() => db.$disconnect());

function senders(outcome: Awaited<ReturnType<Senders["email"]>>): Senders & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    email: vi.fn(async (to: string) => {
      calls.push(`email:${to}`);
      return outcome;
    }),
    whatsapp: vi.fn(async (to: string) => {
      calls.push(`whatsapp:${to}`);
      return outcome;
    }),
  };
}

async function order() {
  const result = await placeOrder(await payload({ email: "guest@example.test" }), context());
  if (!result.ok) throw new Error(result.error);
  return db.order.findFirstOrThrow();
}

describe("notification outbox", () => {
  it("delivers each queued notice once", async () => {
    await order();
    const fake = senders({ kind: "sent", providerMessageId: "m1" });
    const summary = await processOutbox(db, { senders: fake });
    expect(summary).toMatchObject({ claimed: 3, sent: 3 });
    expect(fake.calls.sort()).toEqual(["email:guest@example.test", "email:owner@example.test", "whatsapp:0508882403"]);
    expect((await processOutbox(db, { senders: fake })).claimed).toBe(0);
  });

  it("never sends the same notice twice when two workers run at once", async () => {
    await order();
    const fake = senders({ kind: "sent", providerMessageId: "m1" });
    const [a, b] = await Promise.all([processOutbox(db, { senders: fake }), processOutbox(db, { senders: fake })]);
    expect(a.claimed + b.claimed).toBe(3);
    expect(fake.calls).toHaveLength(3);
  });

  it("does not queue the same notice twice", async () => {
    const row = await order();
    expect(await enqueueOrderNotifications(db, row, "NEW_ORDER")).toBe(0);
    expect(await db.notificationOutbox.count({ where: { template: "NEW_ORDER" } })).toBe(2);
  });

  it("retries a temporary failure later instead of losing it", async () => {
    await order();
    const summary = await processOutbox(db, { senders: senders({ kind: "retry", error: "status 503" }) });
    expect(summary.retried).toBe(3);
    const rows = await db.notificationOutbox.findMany();
    expect(rows.every((row) => row.status === "PENDING" && row.attempts === 1 && row.nextAttemptAt > new Date())).toBe(true);
    // Not due yet, so nothing is picked up.
    expect((await processOutbox(db, { senders: senders({ kind: "sent", providerMessageId: null }) })).claimed).toBe(0);
  });

  it("picks up a notice whose worker died, but not one still in progress", async () => {
    await order();
    const [stale, fresh] = await db.notificationOutbox.findMany({ take: 2 });
    await db.notificationOutbox.update({ where: { id: stale.id }, data: { status: "PROCESSING", lockedAt: new Date(Date.now() - 10 * 60_000) } });
    await db.notificationOutbox.update({ where: { id: fresh.id }, data: { status: "PROCESSING", lockedAt: new Date(Date.now() - 60_000) } });
    await db.notificationOutbox.updateMany({ where: { id: { notIn: [stale.id, fresh.id] } }, data: { status: "SENT" } });
    const summary = await processOutbox(db, { senders: senders({ kind: "sent", providerMessageId: "m" }) });
    expect(summary.claimed).toBe(1);
    expect((await db.notificationOutbox.findUniqueOrThrow({ where: { id: stale.id } })).status).toBe("SENT");
    expect((await db.notificationOutbox.findUniqueOrThrow({ where: { id: fresh.id } })).status).toBe("PROCESSING");
  });

  it("gives up after the last attempt and alerts the business by email", async () => {
    await order();
    await db.notificationOutbox.updateMany({ data: { attempts: 4, maxAttempts: 5 } });
    const summary = await processOutbox(db, { senders: senders({ kind: "retry", error: "status 503" }) });
    expect(summary.failed).toBe(3);
    const alert = await db.notificationOutbox.findMany({ where: { template: "DELIVERY_ALERT" } });
    expect(alert).toHaveLength(1);
    expect(alert[0]).toMatchObject({ channel: "EMAIL", audience: "BUSINESS", status: "PENDING" });
  });

  it("an unconfigured channel waits in PENDING with a long backoff, never a final SKIPPED", async () => {
    const row = await order();
    const summary = await processOutbox(db, {
      senders: senders({ kind: "not_configured", error: "WHATSAPP_ACCESS_TOKEN missing" }),
    });
    expect(summary.skipped).toBe(3);
    const rows = await db.notificationOutbox.findMany();
    expect(rows).toHaveLength(3);
    for (const notice of rows) {
      expect(notice.status).toBe("PENDING");
      // Attempt not burned, retry far in the future: it will send by itself
      // once the channel is configured.
      expect(notice.attempts).toBe(0);
      expect(notice.nextAttemptAt.getTime()).toBeGreaterThan(Date.now() + 3600_000);
      expect(notice.lastError).toContain("ממתין להגדרה");
    }
    expect((await db.order.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("PENDING_CONFIRMATION");
    // Not due, so a later run does not pick them up yet.
    expect((await processOutbox(db, { senders: senders({ kind: "sent", providerMessageId: "m" }) })).claimed).toBe(0);
  });

  it("revives legacy SKIPPED rows instead of leaving them final", async () => {
    await order();
    await db.notificationOutbox.updateMany({ data: { status: "SKIPPED" } });
    const fake = senders({ kind: "sent", providerMessageId: "m1" });
    const summary = await processOutbox(db, { senders: fake });
    expect(summary.sent).toBe(3);
    expect(await db.notificationOutbox.count({ where: { status: "SKIPPED" } })).toBe(0);
  });

  it("the admin can send a skipped or failed notice again", async () => {
    await order();
    await processOutbox(db, { senders: senders({ kind: "permanent", error: "bad recipient" }) });
    const failed = await db.notificationOutbox.findFirstOrThrow({ where: { status: "FAILED", channel: "EMAIL", audience: "CUSTOMER" } });
    expect(await requeueNotification(db, failed.id)).toBe(true);
    const fake = senders({ kind: "sent", providerMessageId: "m2" });
    await processOutbox(db, { senders: fake, orderId: failed.orderId! });
    expect((await db.notificationOutbox.findUniqueOrThrow({ where: { id: failed.id } })).status).toBe("SENT");
  });

  it("a sent notice cannot be re-queued", async () => {
    await order();
    await processOutbox(db, { senders: senders({ kind: "sent", providerMessageId: "m" }) });
    const sent = await db.notificationOutbox.findFirstOrThrow();
    expect(await requeueNotification(db, sent.id)).toBe(false);
  });

  it("without real credentials the real senders wait instead of sending", async () => {
    await order();
    const summary = await processOutbox(db);
    expect(summary.sent).toBe(0);
    expect(summary.skipped).toBe(3);
    expect(await db.notificationOutbox.count({ where: { status: "PENDING" } })).toBe(3);
  });

  it("routes the owner alert to ORDER_NOTIFICATION_EMAIL even if the admin field differs", async () => {
    const previous = process.env.ORDER_NOTIFICATION_EMAIL;
    process.env.ORDER_NOTIFICATION_EMAIL = "inbox@example.test";
    try {
      await order();
      const row = await db.notificationOutbox.findFirstOrThrow({
        where: { template: "NEW_ORDER", channel: "EMAIL", audience: "BUSINESS" },
      });
      expect(row.recipient).toBe("inbox@example.test");
      expect(await db.notificationOutbox.count({ where: { audience: "CUSTOMER", channel: "EMAIL" } })).toBe(1);
    } finally {
      if (previous === undefined) delete process.env.ORDER_NOTIFICATION_EMAIL;
      else process.env.ORDER_NOTIFICATION_EMAIL = previous;
    }
  });
});
