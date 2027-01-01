import { timingSafeEqual } from "node:crypto";

import type { NextRequest } from "next/server";

import { log } from "@/lib/log";
import { processOutbox } from "@/lib/notifications/worker";
import { expireAbandonedPayments } from "@/lib/payments/service";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { pruneRateLimits } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/**
 * Housekeeping: delivers due notifications, closes abandoned online payments,
 * prunes expired rate-limit windows and sessions. Vercel Cron calls it with
 * `Authorization: Bearer $CRON_SECRET`; any external scheduler can too.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new Response("unauthorized", { status: 401 });
  if (!isDatabaseConfigured()) return new Response("database not configured", { status: 503 });

  const db = getPrisma();
  try {
    const outbox = await processOutbox(db, { limit: 20, timeBudgetMs: 40_000 });
    const expired = await expireAbandonedPayments(db, 60);
    const prunedLimits = await pruneRateLimits(db);
    const prunedSessions = await db.adminSession.deleteMany({
      where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: new Date(Date.now() - 7 * 86_400_000) } }] },
    });
    const result = { outbox, expired, prunedLimits, prunedSessions: prunedSessions.count };
    log.info("cron.run", result);
    return Response.json(result);
  } catch (error) {
    log.error("cron.failed", { error: error instanceof Error ? error : String(error) });
    return new Response("error", { status: 500 });
  }
}
