import { timingSafeEqual } from "node:crypto";

import type { NextRequest } from "next/server";

import { totals } from "@/lib/growth/analysis";
import { fetchGa4Data } from "@/lib/growth/ga4";
import { fetchGscData } from "@/lib/growth/gsc";
import { buildAlerts, buildRecommendations } from "@/lib/growth/recommendations";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return false;
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/** Weekly Growth report + alerts. Stores the real snapshot in AuditLog
 * (entityType=GrowthReport) for the dashboard. No data => explicit missing status. */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new Response("unauthorized", { status: 401 });
  const [gsc, ga4] = await Promise.all([fetchGscData(7), fetchGa4Data(7)]);
  const current = totals(gsc.queries);
  const previous = totals(gsc.previousQueries);
  const errors = [gsc.error, ga4.error].filter((e): e is string => Boolean(e));
  if (!gsc.configured) errors.push("Search Console API לא מחובר — חסרה הרשאת API");
  if (!ga4.configured) errors.push("GA4 Data API לא מחובר — חסרה הרשאת API");
  const alerts = buildAlerts(current, previous, errors);
  const recommendations = buildRecommendations(gsc.queries, gsc.previousQueries, gsc.pages, gsc.previousPages);
  const report = {
    generatedAt: new Date().toISOString(),
    gscConfigured: gsc.configured, ga4Configured: ga4.configured,
    clicks: current.clicks, impressions: current.impressions, ctr: current.ctr, position: current.position,
    previousClicks: previous.clicks, previousImpressions: previous.impressions,
    organicSessions: ga4.organicSessions, purchases: ga4.purchases, revenue: ga4.revenue,
    alerts, opportunities: recommendations.slice(0, 5).map((r) => r.title),
  };
  if (isDatabaseConfigured()) {
    await getPrisma().auditLog.create({
      data: { action: "growth.weekly_report", entityType: "GrowthReport", entityId: "weekly", details: report },
    }).catch(() => undefined);
  }
  return Response.json(report);
}
