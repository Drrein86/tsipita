import { createHash } from "node:crypto";

import type { Db } from "@/lib/db/menu-repo";
import { utc } from "@/lib/db/sql";

/**
 * Fixed-window limiter shared by every serverless instance. One atomic
 * statement per hit, so parallel requests can't both slip under the limit.
 * Keys are hashed — no phone numbers or IPs are stored in clear.
 */
export function rateLimitKey(scope: string, value: string): string {
  return `${scope}:${createHash("sha256").update(value).digest("hex").slice(0, 32)}`;
}

export async function hitRateLimit(
  db: Db,
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; count: number }> {
  const current = new Date();
  const now = utc(current);
  const windowOpenedAfter = utc(new Date(current.getTime() - windowSeconds * 1000));
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "windowStart")
    VALUES (${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimit"."windowStart" < ${windowOpenedAfter} THEN 1
        ELSE "RateLimit"."count" + 1
      END,
      "windowStart" = CASE
        WHEN "RateLimit"."windowStart" < ${windowOpenedAfter} THEN ${now}
        ELSE "RateLimit"."windowStart"
      END
    RETURNING "count"
  `;
  const count = Number(rows[0]?.count ?? 0);
  return { allowed: count <= limit, count };
}

export async function resetRateLimit(db: Db, key: string): Promise<void> {
  await db.rateLimit.deleteMany({ where: { key } });
}

/** Old windows are useless; called opportunistically by the cron job. */
export async function pruneRateLimits(db: Db): Promise<number> {
  const result = await db.rateLimit.deleteMany({
    where: { windowStart: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  });
  return result.count;
}
