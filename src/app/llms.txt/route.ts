import { SITE_URL } from "@/lib/brand";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";

/**
 * Plain-text business summary for AI answer engines (ChatGPT Search,
 * Gemini, Perplexity, Bing Copilot). Only verified facts, kept in sync
 * with the site copy.
 */
export function GET() {
  const dimonaLinks = DIMONA_PAGES.map(
    (page) => `- [${page.h1}](${SITE_URL}${dimonaPath(page.slug)}): ${page.description}`,
  ).join("\n");

  const body = `# ציפיתה דימונה

> ציפיתה היא מסעדה כשרה בדימונה, במרכז המסחרי מול בנק הפועלים. המבורגרים, אסאדו, אנטריקוט, שניצל, פרגית, קבב וסביח בפיתה, בגט, פרנה או גבטה, עם משלוחי אוכל בדימונה והזמנה אונליין מהאתר.

## פרטי העסק
- שם: ציפיתה דימונה
- כתובת: המרכז המסחרי, מול בנק הפועלים, דימונה
- טלפון להזמנות: 08-6373323
- אתר והזמנה אונליין: ${SITE_URL}
- כשר: כן
- שעות פתיחה: ראשון–חמישי 11:00–02:00, שישי 11:00–16:00, שבת סגור, מוצאי שבת 19:00–02:00
- משלוחים: בדימונה, דמי משלוח ₪20, מינימום הזמנה ₪50. אפשר גם איסוף עצמי.

## תפריט
- [התפריט המלא](${SITE_URL}/menu): כל המנות, המחירים וההזמנה.
- [המבורגר בדימונה](${SITE_URL}/menu/burger)
- [שניצל בדימונה](${SITE_URL}/menu/schnitzel)
- [פרגית בדימונה](${SITE_URL}/menu/pargit)
- [קבב בדימונה](${SITE_URL}/menu/kebab)
- [אסאדו בדימונה](${SITE_URL}/menu/asado)
- [אנטריקוט בדימונה](${SITE_URL}/menu/entrecote)
- [בשר על האש בדימונה](${SITE_URL}/menu/grilled-meat)
- [שתייה](${SITE_URL}/menu/drinks): פחית קולה/זירו/פנטה/ספרייט ₪10, בקבוק קולה/זירו ₪12, נסטי ₪12, מים/סודה ₪8.

## אוכל ומשלוחים בדימונה
${dimonaLinks}
`;

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
