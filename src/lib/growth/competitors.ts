/** Local Dimona competitors observed in real search checks (2026-12-28).
 * Infrastructure only: no metrics are stored or shown until actually collected
 * (e.g. via a SERP source). status stays "not-collected" until then. */
export interface Competitor {
  name: string;
  sharedKeywords: string[];
  status: "not-collected";
  note: string;
}

const shared = ["מסעדות בדימונה", "משלוחים בדימונה", "המבורגר בדימונה", "אוכל בדימונה"];
export const COMPETITORS: Competitor[] = [
  "רוקפור", "הדרומית / שיפודאלי", "באבי בשרים", "Mister-B-10 / B10",
  "בגט בגט / השניצליה", "אושי אושי", "התוניסאי", "איזי",
].map((name) => ({
  name,
  sharedKeywords: shared,
  status: "not-collected" as const,
  note: "נצפה בתוצאות חיפוש בדימונה בבדיקה ב-2026-12-28. נתוני דירוג/תוכן טרם נאספו — לא מוצגים מספרים.",
}));
