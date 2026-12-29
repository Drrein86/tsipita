import { requireAdmin } from "@/lib/auth";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";
import { lowCtrOpportunities, strikingDistance, totals } from "@/lib/growth/analysis";
import { fetchGscData } from "@/lib/growth/gsc";
import { TRACKED_KEYWORDS } from "@/lib/growth/keywords";

export const dynamic = "force-dynamic";

const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const num = (value: number) => value.toLocaleString("he-IL");

export default async function GrowthPage() {
  await requireAdmin();
  const gsc = await fetchGscData(28);
  const summary = totals(gsc.queries);
  const lowCtr = lowCtrOpportunities(gsc.pages);
  const striking = strikingDistance(gsc.queries);
  const tracked = new Map(TRACKED_KEYWORDS.map((item) => [item.query, item.targetPath]));
  const trackedRows = gsc.queries.filter((row) => tracked.has(row.keys[0] ?? ""));
  const gaConfigured = Boolean(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || process.env.NEXT_PUBLIC_GA_ID);
  const verificationConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">קידום אורגני</h1>
        <p className="text-ash mt-2">
          חשיפות, קליקים, CTR ומיקום מ-Google Search Console, 28 ימים אחרונים. רק נתונים
          אמיתיים — בלי חיבור מוצג מצב ריק.
        </p>
      </div>

      <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
        <h2 className="text-bone text-2xl leading-none">מצב חיבורים</h2>
        <ul className="text-ash mt-3 space-y-2 text-[0.95rem]">
          <li>אימות Search Console באתר: {verificationConfigured ? "מוגדר ✅" : "לא מוגדר — צריך קוד אימות מאליאור"}</li>
          <li>Search Console API: {gsc.configured ? (gsc.error ? `שגיאה: ${gsc.error}` : "מחובר ✅") : "לא מחובר — צריך הרשאה מאליאור"}</li>
          <li>Google Analytics 4: {gaConfigured ? "מחובר ✅" : "לא מחובר — צריך מזהה GA4 מאליאור"}</li>
          <li>
            אירועי המרה בקוד: לחיצת הזמנה, WhatsApp, טלפון, הגעה לתשלום והשלמת הזמנה
            נשלחים ל-dataLayer/GA4.
          </li>
        </ul>
        {!gsc.configured ? (
          <div className="text-ash mt-4 space-y-2 text-[0.95rem] leading-relaxed">
            <p className="text-bone font-bold">מה צריך מאליאור כדי להפעיל:</p>
            <ol className="list-decimal space-y-1 ps-5">
              <li>להיכנס ל-Google Search Console עם חשבון הגוגל של העסק ולהוסיף את tzipita.com.</li>
              <li>לתת קוד אימות לאתר, או לאשר אימות דרך DNS.</li>
              <li>להוסיף את חשבון השירות כמשתמש בנכס, או לאשר חיבור OAuth לקריאה בלבד.</li>
              <li>לתת מזהה GA4 (G-…) כדי לראות הזמנות שהגיעו מגוגל.</li>
            </ol>
          </div>
        ) : null}
      </section>

      {gsc.configured && !gsc.error ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["קליקים מגוגל", num(summary.clicks)],
              ["חשיפות", num(summary.impressions)],
              ["CTR ממוצע", pct(summary.ctr)],
              ["מיקום ממוצע", summary.position ? summary.position.toFixed(1) : "—"],
            ].map(([label, value]) => (
              <section key={label} className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5">
                <p className="text-ash text-sm">{label}</p>
                <p className="text-bone mt-1 text-3xl font-black">{value}</p>
              </section>
            ))}
          </div>

          <Table
            title="ביטויים מרכזיים בדימונה"
            empty="אין עדיין נתונים לביטויים המרכזיים בתקופה זו."
            rows={trackedRows.map((row) => [
              row.keys[0] ?? "",
              tracked.get(row.keys[0] ?? "") ?? "",
              num(row.clicks),
              num(row.impressions),
              pct(row.ctr),
              row.position.toFixed(1),
            ])}
          />
          <Table
            title="עמודים מובילים מגוגל"
            empty="אין עדיין נתוני עמודים בתקופה זו."
            rows={[...gsc.pages]
              .sort((a, b) => b.clicks - a.clicks)
              .slice(0, 35)
              .map((row) => [
                row.keys[0] ?? "",
                "",
                num(row.clicks),
                num(row.impressions),
                pct(row.ctr),
                row.position.toFixed(1),
              ])}
          />
          <Opportunities title="הרבה חשיפות, מעט קליקים" items={lowCtr} />
          <Opportunities title="ביטויים במיקום 5–20" items={striking} />
        </>
      ) : (
        <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
          <h2 className="text-bone text-2xl leading-none">אין עדיין נתונים</h2>
          <p className="text-ash mt-2 leading-relaxed">
            אחרי חיבור Search Console יופיעו כאן כניסות אורגניות, מילות מפתח, עמודים מובילים,
            הזדמנויות CTR וביטויים במיקום 5–20. הזמנות מגוגל יוצגו אחרי חיבור GA4.
          </p>
        </section>
      )}

      <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
        <h2 className="text-bone text-2xl leading-none">מעקב עמודים וביטויים</h2>
        <p className="text-ash mt-2">
          {35} עמודים ב-sitemap, {TRACKED_KEYWORDS.length} ביטויי דימונה במעקב,{" "}
          {DIMONA_PAGES.length} עמודי נחיתה: {DIMONA_PAGES.map((page) => dimonaPath(page.slug)).join(", ")}
        </p>
        <ul className="text-ash mt-3 grid gap-1 text-[0.9rem] sm:grid-cols-2">
          {TRACKED_KEYWORDS.map((item) => (
            <li key={item.query}>
              {item.query} ← {item.targetPath}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Table({ title, empty, rows }: { title: string; empty: string; rows: string[][] }) {
  return (
    <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
      <h2 className="text-bone text-2xl leading-none">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-ash mt-2">{empty}</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-start text-[0.9rem]">
            <thead>
              <tr className="text-ash">
                <th className="py-2 pe-3 text-start">ביטוי / עמוד</th>
                <th className="py-2 pe-3 text-start">יעד</th>
                <th className="py-2 pe-3 text-start">קליקים</th>
                <th className="py-2 pe-3 text-start">חשיפות</th>
                <th className="py-2 pe-3 text-start">CTR</th>
                <th className="py-2 text-start">מיקום</th>
              </tr>
            </thead>
            <tbody className="text-bone">
              {rows.map((row) => (
                <tr key={row.join("|")} className="border-bone/10 border-t">
                  {row.map((cell, index) => (
                    <td key={index} className="py-2 pe-3">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Opportunities({
  title,
  items,
}: {
  title: string;
  items: { key: string; impressions: number; ctr: number; position: number; suggestion: string }[];
}) {
  return (
    <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
      <h2 className="text-bone text-2xl leading-none">{title}</h2>
      {items.length === 0 ? (
        <p className="text-ash mt-2">אין הזדמנויות כאלה בנתוני התקופה.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.slice(0, 15).map((item) => (
            <li key={item.key} className="text-ash text-[0.95rem] leading-relaxed">
              <span className="text-bone font-bold">{item.key}</span> — {num(item.impressions)}{" "}
              חשיפות, CTR {pct(item.ctr)}, מיקום {item.position.toFixed(1)}. {item.suggestion}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
