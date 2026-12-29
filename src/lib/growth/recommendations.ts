import { lowCtrOpportunities, strikingDistance, type GscRow } from "./analysis";

/** Rule-based "AI" recommendations over real GSC rows only. Empty data => no recommendations. */
export interface Recommendation {
  kind: "low-ctr" | "striking" | "losing" | "new-opportunity" | "improve-page";
  title: string;
  explanation: string;
  importance: "גבוהה" | "בינונית" | "נמוכה";
  action: string;
  score: number;
}

export function buildRecommendations(current: GscRow[], previous: GscRow[], pages: GscRow[], previousPages: GscRow[]): Recommendation[] {
  const recs: Recommendation[] = [];
  for (const item of lowCtrOpportunities(pages, 50).slice(0, 5)) {
    recs.push({
      kind: "low-ctr", title: `חשיפות בלי קליקים: ${item.key}`,
      explanation: `${item.impressions} חשיפות, CTR ${(item.ctr * 100).toFixed(1)}%, מיקום ${item.position.toFixed(1)} בנתוני Search Console.`,
      importance: item.impressions >= 500 ? "גבוהה" : "בינונית",
      action: "לחדד Title ו-Meta Description בעורך ה-SEO למטה, לשמור Preview ולאשר לפני פרסום.",
      score: item.impressions,
    });
  }
  for (const item of strikingDistance(current).slice(0, 5)) {
    recs.push({
      kind: "striking", title: `ביטוי במיקום ${item.position.toFixed(1)}: ${item.key}`,
      explanation: `${item.impressions} חשיפות ו-${item.clicks} קליקים. קרוב לעמוד הראשון.`,
      importance: item.position <= 10 ? "גבוהה" : "בינונית",
      action: "להוסיף תוכן ו-FAQ לעמוד היעד וקישורים פנימיים מעמודים חזקים.",
      score: item.impressions * 2,
    });
  }
  const prevMap = new Map(previous.map((r) => [r.keys[0] ?? "", r]));
  for (const row of current) {
    const key = row.keys[0] ?? "";
    const prev = prevMap.get(key);
    if (prev && prev.impressions >= 50 && row.position - prev.position >= 3) {
      recs.push({
        kind: "losing", title: `ירידת דירוג: ${key}`,
        explanation: `מיקום ${prev.position.toFixed(1)} בתקופה הקודמת ← ${row.position.toFixed(1)} עכשיו, ${row.impressions} חשיפות.`,
        importance: "גבוהה", action: "לרענן תוכן בעמוד היעד, לבדוק כותרות וקישורים פנימיים.",
        score: row.impressions * 3,
      });
    } else if (!prev && row.impressions >= 50) {
      recs.push({
        kind: "new-opportunity", title: `הזדמנות חדשה: ${key}`,
        explanation: `ביטוי חדש בתקופה: ${row.impressions} חשיפות, מיקום ${row.position.toFixed(1)}.`,
        importance: "בינונית", action: "לוודא שיש עמוד יעד ממוקד לביטוי ולחזק אותו בקישור פנימי.",
        score: row.impressions,
      });
    }
  }
  const prevPageMap = new Map(previousPages.map((r) => [r.keys[0] ?? "", r]));
  for (const row of [...pages].sort((a, b) => b.impressions - a.impressions).slice(0, 3)) {
    const prev = prevPageMap.get(row.keys[0] ?? "");
    if (prev && prev.clicks > 0 && row.clicks < prev.clicks * 0.7) {
      recs.push({
        kind: "improve-page", title: `עמוד מאבד קליקים: ${row.keys[0]}`,
        explanation: `${prev.clicks} קליקים בתקופה הקודמת ← ${row.clicks} עכשיו.`,
        importance: "בינונית", action: "לשפר Title/Description ותוכן, ולבדוק שהעמוד עונה על כוונת החיפוש.",
        score: prev.clicks * 10,
      });
    }
  }
  return recs.sort((a, b) => b.score - a.score).slice(0, 12);
}

/** Alerts for automations, from real period comparison only. */
export function buildAlerts(current: { impressions: number; position: number }, previous: { impressions: number; position: number }, errors: string[]): string[] {
  const alerts: string[] = [];
  for (const error of errors) alerts.push(`תקלת חיבור לגוגל: ${error}`);
  if (previous.impressions >= 100 && current.impressions < previous.impressions * 0.7)
    alerts.push(`ירידה משמעותית בחשיפות: ${previous.impressions} ← ${current.impressions}`);
  if (previous.position > 0 && current.position - previous.position >= 3)
    alerts.push(`ירידה במיקום הממוצע: ${previous.position.toFixed(1)} ← ${current.position.toFixed(1)}`);
  return alerts;
}
