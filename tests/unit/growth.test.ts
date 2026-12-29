import { describe, expect, it } from "vitest";

import { lowCtrOpportunities, strikingDistance, totals } from "@/lib/growth/analysis";
import { TRACKED_KEYWORDS } from "@/lib/growth/keywords";

const row = (key: string, clicks: number, impressions: number, position: number) => ({
  keys: [key],
  clicks,
  impressions,
  ctr: impressions ? clicks / impressions : 0,
  position,
});

describe("organic growth analysis", () => {
  it("flags high impressions with low CTR only", () => {
    const result = lowCtrOpportunities([
      row("/a", 1, 500, 8),
      row("/b", 50, 500, 3),
      row("/c", 0, 20, 9),
    ]);
    expect(result.map((item) => item.key)).toEqual(["/a"]);
  });

  it("flags striking distance positions 5-20", () => {
    const result = strikingDistance([
      row("מסעדות בדימונה", 2, 100, 7),
      row("אוכל בדימונה", 20, 100, 2),
      row("גריל", 0, 10, 30),
    ]);
    expect(result.map((item) => item.key)).toEqual(["מסעדות בדימונה"]);
  });

  it("totals real rows without inventing data", () => {
    expect(totals([])).toEqual({ clicks: 0, impressions: 0, ctr: 0, position: 0 });
    const summary = totals([row("a", 10, 100, 5), row("b", 10, 300, 9)]);
    expect(summary.clicks).toBe(20);
    expect(summary.impressions).toBe(400);
    expect(summary.ctr).toBeCloseTo(0.05);
    expect(summary.position).toBeCloseTo(8);
  });

  it("tracks central Dimona keywords with target pages", () => {
    expect(TRACKED_KEYWORDS.length).toBeGreaterThanOrEqual(40);
    expect(TRACKED_KEYWORDS.every((item) => item.targetPath.startsWith("/"))).toBe(true);
  });
});

import { buildAlerts, buildRecommendations } from "@/lib/growth/recommendations";
import { COMPETITORS } from "@/lib/growth/competitors";

describe("growth recommendations and alerts", () => {
  it("recommends only from real rows, with explanation and action", () => {
    expect(buildRecommendations([], [], [], [])).toEqual([]);
    const recs = buildRecommendations(
      [row("המבורגר בדימונה", 2, 400, 8)],
      [row("המבורגר בדימונה", 5, 300, 4)],
      [row("https://www.tzipita.com/dimona/grill", 1, 600, 9)],
      [],
    );
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.every((r) => r.explanation && r.action && r.importance)).toBe(true);
  });
  it("alerts on real drops and connection errors only", () => {
    expect(buildAlerts({ impressions: 100, position: 5 }, { impressions: 110, position: 5 }, [])).toEqual([]);
    expect(buildAlerts({ impressions: 50, position: 9 }, { impressions: 200, position: 5 }, ["GA4 403"]).length).toBe(3);
  });
  it("competitors carry no invented metrics", () => {
    expect(COMPETITORS.every((c) => c.status === "not-collected")).toBe(true);
  });
});
