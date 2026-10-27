import type { NotificationOutbox, PrismaClient } from "@prisma/client";

import { SITE_URL } from "@/lib/brand";
import { utc } from "@/lib/db/sql";
import { log } from "@/lib/log";
import { enqueueOrderNotifications, type NotificationTemplate } from "@/lib/notifications/enqueue";
import { sendEmail, sendWhatsApp, type SendOutcome } from "@/lib/notifications/channels";
import { renderEmail, whatsappParameters, type BusinessInfo } from "@/lib/notifications/templates";
import { toOrder } from "@/lib/orders/repo";

/**
 * Delivers outbox rows. Safe to run from many places at once (right after an
 * order via after(), from the cron job, from the admin's "retry" button):
 * rows are claimed with FOR UPDATE SKIP LOCKED, so each is sent by one worker.
 */

export type Senders = {
  email: typeof sendEmail;
  whatsapp: typeof sendWhatsApp;
};

const defaultSenders: Senders = { email: sendEmail, whatsapp: sendWhatsApp };

/** 1m, 5m, 15m, 1h, 3h — then the row is marked FAILED. */
const BACKOFF_SECONDS = [60, 300, 900, 3600, 10800];
const STALE_LOCK_SECONDS = 300;

export function backoffSeconds(attempt: number): number {
  return BACKOFF_SECONDS[Math.min(Math.max(attempt - 1, 0), BACKOFF_SECONDS.length - 1)];
}

async function claim(db: PrismaClient, limit: number, orderId?: string): Promise<NotificationOutbox[]> {
  const current = new Date();
  const now = utc(current);
  const staleBefore = utc(new Date(current.getTime() - STALE_LOCK_SECONDS * 1000));
  if (orderId) {
    return db.$queryRaw<NotificationOutbox[]>`
      UPDATE "NotificationOutbox" SET "status" = 'PROCESSING', "lockedAt" = ${now}, "attempts" = "attempts" + 1, "updatedAt" = ${now}
      WHERE "id" IN (
        SELECT "id" FROM "NotificationOutbox"
        WHERE "orderId" = ${orderId}
          AND (("status" = 'PENDING' AND "nextAttemptAt" <= ${now})
            OR ("status" = 'PROCESSING' AND "lockedAt" < ${staleBefore}))
        ORDER BY "createdAt"
        LIMIT ${limit}
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *`;
  }
  return db.$queryRaw<NotificationOutbox[]>`
    UPDATE "NotificationOutbox" SET "status" = 'PROCESSING', "lockedAt" = ${now}, "attempts" = "attempts" + 1, "updatedAt" = ${now}
    WHERE "id" IN (
      SELECT "id" FROM "NotificationOutbox"
      WHERE ("status" = 'PENDING' AND "nextAttemptAt" <= ${now})
         OR ("status" = 'PROCESSING' AND "lockedAt" < ${staleBefore})
      ORDER BY "nextAttemptAt"
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    RETURNING *`;
}

async function business(db: PrismaClient): Promise<BusinessInfo> {
  const row = await db.businessSettings.findUnique({
    where: { id: 1 },
    select: { businessName: true, phone: true },
  });
  return { businessName: row?.businessName ?? "ציפיתה", phone: row?.phone ?? null, siteUrl: SITE_URL };
}

async function deliver(db: PrismaClient, row: NotificationOutbox, info: BusinessInfo, senders: Senders): Promise<SendOutcome> {
  if (!row.orderId) return { kind: "permanent", error: "no order" };
  const orderRow = await db.order.findUnique({ where: { id: row.orderId } });
  if (!orderRow) return { kind: "permanent", error: "order not found" };
  const order = toOrder(orderRow);
  const template = row.template as NotificationTemplate;

  if (row.channel === "EMAIL") {
    const statusUrl = row.audience === "CUSTOMER" ? `${SITE_URL}/order/${orderRow.publicToken}` : null;
    const message = renderEmail(template, order, info, statusUrl);
    return senders.email(row.recipient, message, row.dedupeKey);
  }
  return senders.whatsapp(row.recipient, template, whatsappParameters(template, order));
}

export type ProcessSummary = { claimed: number; sent: number; retried: number; failed: number; skipped: number };

export async function processOutbox(
  db: PrismaClient,
  options: { limit?: number; orderId?: string; senders?: Senders } = {},
): Promise<ProcessSummary> {
  const rows = await claim(db, options.limit ?? 20, options.orderId);
  const summary: ProcessSummary = { claimed: rows.length, sent: 0, retried: 0, failed: 0, skipped: 0 };
  if (rows.length === 0) return summary;

  const info = await business(db);
  const senders = options.senders ?? defaultSenders;

  for (const row of rows) {
    let outcome: SendOutcome;
    try {
      outcome = await deliver(db, row, info, senders);
    } catch (error) {
      outcome = { kind: "retry", error: error instanceof Error ? error.name : "unknown" };
    }

    if (outcome.kind === "sent") {
      await db.notificationOutbox.update({
        where: { id: row.id },
        data: { status: "SENT", sentAt: new Date(), providerMessageId: outcome.providerMessageId, lastError: null, lockedAt: null },
      });
      summary.sent += 1;
      continue;
    }

    if (outcome.kind === "not_configured") {
      // Waiting for setup is not a failure of the order. The admin can resend later.
      await db.notificationOutbox.update({
        where: { id: row.id },
        data: { status: "SKIPPED", lastError: outcome.error, lockedAt: null },
      });
      summary.skipped += 1;
      continue;
    }

    const exhausted = outcome.kind === "permanent" || row.attempts >= row.maxAttempts;
    if (exhausted) {
      await db.notificationOutbox.update({
        where: { id: row.id },
        data: { status: "FAILED", lastError: outcome.error.slice(0, 300), lockedAt: null },
      });
      summary.failed += 1;
      log.error("notification.failed", {
        orderId: row.orderId,
        channel: row.channel,
        audience: row.audience,
        template: row.template,
        reason: outcome.error.slice(0, 200),
      });
      // A business WhatsApp that never arrived falls back to an email alert.
      if (row.audience === "BUSINESS" && row.channel === "WHATSAPP" && row.orderId) {
        const order = await db.order.findUnique({ where: { id: row.orderId } });
        if (order) await enqueueOrderNotifications(db, order, "DELIVERY_ALERT");
      }
      continue;
    }

    await db.notificationOutbox.update({
      where: { id: row.id },
      data: {
        status: "PENDING",
        lastError: outcome.error.slice(0, 300),
        lockedAt: null,
        nextAttemptAt: new Date(Date.now() + backoffSeconds(row.attempts) * 1000),
      },
    });
    summary.retried += 1;
  }

  return summary;
}

/** Admin "send again". Only for rows that did not go out. */
export async function requeueNotification(db: PrismaClient, id: string): Promise<boolean> {
  const result = await db.notificationOutbox.updateMany({
    where: { id, status: { in: ["FAILED", "SKIPPED"] } },
    data: { status: "PENDING", attempts: 0, nextAttemptAt: new Date(), lastError: null, lockedAt: null },
  });
  return result.count === 1;
}
