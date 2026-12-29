/** Pure analysis over real Search Console rows. No data is invented here. */
export interface GscRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

export interface Opportunity {
  key: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  suggestion: string;
}

/** Pages/queries with many impressions but weak CTR: title/description work. */
export function lowCtrOpportunities(rows: GscRow[], minImpressions = 100): Opportunity[] {
  return rows
    .filter((row) => row.impressions >= minImpressions && row.ctr < 0.02)
    .sort((a, b) => b.impressions - a.impressions)
    .map((row) => ({
      key: row.keys[0] ?? "",
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.ctr,
      position: row.position,
      suggestion:
        "הרבה חשיפות ומעט קליקים: לחדד Title עם הביטוי המרכזי והמחיר/מבצע, ו-Description עם משלוח ₪20, מינימום ₪50 ושעות עד 02:00.",
    }));
}

/** Queries ranked 5-20: striking distance, content/internal-link work. */
export function strikingDistance(rows: GscRow[]): Opportunity[] {
  return rows
    .filter((row) => row.position >= 5 && row.position <= 20 && row.impressions > 0)
    .sort((a, b) => a.position - b.position)
    .map((row) => ({
      key: row.keys[0] ?? "",
      clicks: row.clicks,
      impressions: row.impressions,
      ctr: row.ctr,
      position: row.position,
      suggestion:
        "מיקום 5–20: להוסיף תוכן ייחודי לעמוד היעד, קישורים פנימיים מעמודים חזקים, FAQ ממוקד לביטוי וביקורות בגוגל.",
    }));
}

export function totals(rows: GscRow[]) {
  const clicks = rows.reduce((sum, row) => sum + row.clicks, 0);
  const impressions = rows.reduce((sum, row) => sum + row.impressions, 0);
  const weightedPosition =
    impressions > 0
      ? rows.reduce((sum, row) => sum + row.position * row.impressions, 0) / impressions
      : 0;
  return {
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position: weightedPosition,
  };
}
