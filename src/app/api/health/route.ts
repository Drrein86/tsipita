import { getPrisma, isDatabaseConfigured, isPreviewDemoMode } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 10;

/**
 * Liveness/readiness probe for uptime checks. Deliberately carries no
 * business or customer data: only whether the database answers and how
 * old the oldest undelivered notification is (an age and a count, never
 * a recipient, order id or error text).
 */
export async function GET() {
  const checkedAt = new Date().toISOString();
  const headers = { "cache-control": "private, no-store" };

  if (isPreviewDemoMode()) {
    // Preview without a safe separate database is a read-only demo by
    // design; that is not an outage.
    return Response.json(
      { status: "degraded", db: "preview-demo", outbox: null, checkedAt },
      { headers },
    );
  }
  if (!isDatabaseConfigured()) {
    return Response.json(
      { status: "error", db: "unconfigured", outbox: null, checkedAt },
      { status: 503, headers },
    );
  }

  try {
    const db = getPrisma();
    const ping = (async () => {
      await db.$queryRaw`SELECT 1`;
      const [pending, oldest] = await Promise.all([
        db.notificationOutbox.count({ where: { status: "PENDING" } }),
        db.notificationOutbox.findFirst({
          where: { status: "PENDING" },
          orderBy: { createdAt: "asc" },
          select: { createdAt: true },
        }),
      ]);
      return { pending, oldest };
    })();
    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("health check timed out")), 3000);
    });
    const { pending, oldest } = await Promise.race([ping, timeout]);
    const oldestPendingAgeSeconds = oldest
      ? Math.max(0, Math.floor((Date.now() - oldest.createdAt.getTime()) / 1000))
      : null;
    return Response.json(
      {
        status: "ok",
        db: "ok",
        outbox: { pending, oldestPendingAgeSeconds },
        checkedAt,
      },
      { headers },
    );
  } catch {
    return Response.json(
      { status: "error", db: "error", outbox: null, checkedAt },
      { status: 503, headers },
    );
  }
}
