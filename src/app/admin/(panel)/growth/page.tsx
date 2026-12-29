import { saveSeoOverride } from "@/app/actions/growth";
import { requireAdmin } from "@/lib/auth";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";
import { totals, type GscRow } from "@/lib/growth/analysis";
import { COMPETITORS } from "@/lib/growth/competitors";
import { fetchGa4Data } from "@/lib/growth/ga4";
import { fetchGscData } from "@/lib/growth/gsc";
import { TRACKED_KEYWORDS } from "@/lib/growth/keywords";
import { buildAlerts, buildRecommendations } from "@/lib/growth/recommendations";
import { listSeoOverrides } from "@/lib/growth/seo-overrides";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const num = (v: number) => Math.round(v).toLocaleString("he-IL");
const ils = (v: number) => `₪${v.toLocaleString("he-IL", { maximumFractionDigits: 0 })}`;
const delta = (cur: number, prev: number) => (prev === 0 ? "אין תקופה קודמת להשוואה" : `${cur >= prev ? "▲" : "▼"} ${Math.abs(((cur - prev) / prev) * 100).toFixed(1)}% מול תקופה קודמת`);

function bucket(daily: GscRow[], size: number) {
  const out: { label: string; clicks: number; impressions: number }[] = [];
  for (let i = 0; i < daily.length; i += size) {
    const slice = daily.slice(i, i + size);
    out.push({ label: slice[0]?.keys[0]?.slice(5) ?? "", clicks: slice.reduce((s, r) => s + r.clicks, 0), impressions: slice.reduce((s, r) => s + r.impressions, 0) });
  }
  return out;
}

export default async function GrowthPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  await requireAdmin("settings.edit");
  const params = await searchParams;
  const [gsc, ga4, overrides] = await Promise.all([fetchGscData(28), fetchGa4Data(28), listSeoOverrides()]);
  const summary = totals(gsc.queries);
  const previous = totals(gsc.previousQueries);
  const recommendations = buildRecommendations(gsc.queries, gsc.previousQueries, gsc.pages, gsc.previousPages);
  const errors = [gsc.error, ga4.error].filter((e): e is string => Boolean(e));
  const alerts = buildAlerts(summary, previous, errors);
  const tracked = new Map(TRACKED_KEYWORDS.map((k) => [k.query, k.targetPath]));
  const trackedRows = gsc.queries.filter((r) => tracked.has(r.keys[0] ?? ""));
  const conversionRate = ga4.organicSessions > 0 ? ga4.purchases / ga4.organicSessions : 0;
  const avgOrder = ga4.purchases > 0 ? ga4.revenue / ga4.purchases : 0;
  let lastReport: { createdAt: Date; details: unknown } | null = null;
  if (isDatabaseConfigured()) {
    lastReport = await getPrisma().auditLog.findFirst({ where: { entityType: "GrowthReport" }, orderBy: { createdAt: "desc" } }).catch(() => null);
  }
  const reportDetails = (lastReport?.details ?? {}) as { alerts?: string[]; generatedAt?: string };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">REIN Growth — ציפיתה</h1>
        <p className="text-ash mt-2">נתונים אמיתיים בלבד מ-Search Console ו-GA4 דרך API. בלי הרשאה מוצג סטטוס חסר, לא מספרים.</p>
        {params.saved ? <p className="mt-2 font-bold text-emerald-400">{params.saved === "published" ? "פורסם לאתר ✅" : "נשמרה טיוטה — לא פורסם"}</p> : null}
        {params.error ? <p className="mt-2 font-bold text-red-400">שגיאה: {params.error}</p> : null}
      </div>

      <Section title="1. אימות חיבורים">
        <ul className="text-ash space-y-2">
          <li>Search Console (נכס מאומת tzipita.com): {gsc.configured ? (gsc.error ? `❌ שגיאת API: ${gsc.error}` : "✅ API מחובר, נתונים מתקבלים אוטומטית") : "⚠️ נכס מאומת, אבל חסרה הרשאת API — צריך חשבון שירות כמשתמש בנכס או OAuth"}</li>
          <li>GA4 (תג באתר): {ga4.tagConfigured ? "✅ תג מוגדר" : "⚠️ תג לא מוגדר בסביבה זו"} · GA4 Data API: {ga4.configured ? (ga4.error ? `❌ ${ga4.error}` : "✅ מחובר") : "⚠️ חסרה הרשאת API לאותו חשבון שירות/OAuth בנכס GA4"}</li>
          <li>בדיקה אחרונה: {new Date(gsc.checkedAt).toLocaleString("he-IL")} · תקופה {gsc.startDate} עד {gsc.endDate} · עדכון אוטומטי בכל טעינת דשבורד + דוח שבועי בקרון</li>
        </ul>
        {alerts.length ? <ul className="mt-3 space-y-1 font-bold text-amber-400">{alerts.map((a) => <li key={a}>⚠️ {a}</li>)}</ul> : null}
      </Section>

      <Section title="2. דשבורד SEO — 28 ימים">
        {gsc.configured && !gsc.error ? (
          <>
            <Cards items={[
              ["חשיפות", num(summary.impressions), delta(summary.impressions, previous.impressions)],
              ["קליקים מגוגל", num(summary.clicks), delta(summary.clicks, previous.clicks)],
              ["CTR", pct(summary.ctr), `קודם ${pct(previous.ctr)}`],
              ["מיקום ממוצע", summary.position ? summary.position.toFixed(1) : "—", `קודם ${previous.position ? previous.position.toFixed(1) : "—"}`],
              ["כניסות אורגניות (GA4)", ga4.configured && !ga4.error ? num(ga4.organicSessions) : "חסר חיבור GA4 API", ""],
            ]} />
            <Chart title="יומי — קליקים" data={bucket(gsc.daily, 1).map((d) => ({ label: d.label, value: d.clicks }))} />
            <Chart title="שבועי — חשיפות" data={bucket(gsc.daily, 7).map((d) => ({ label: d.label, value: d.impressions }))} />
            <Chart title="חודשי (28 ימים) — קליקים מול קודם" data={[{ label: "קודם", value: previous.clicks }, { label: "נוכחי", value: summary.clicks }]} />
            <Table title="עמודים מובילים" rows={[...gsc.pages].sort((a, b) => b.clicks - a.clicks).slice(0, 35).map((r) => [r.keys[0] ?? "", num(r.clicks), num(r.impressions), pct(r.ctr), r.position.toFixed(1)])} />
            <Table title="ביטויי חיפוש מובילים" rows={[...gsc.queries].sort((a, b) => b.clicks - a.clicks).slice(0, 35).map((r) => [r.keys[0] ?? "", num(r.clicks), num(r.impressions), pct(r.ctr), r.position.toFixed(1)])} />
            <Table title={`ביטויים מרכזיים במעקב (${trackedRows.length}/${TRACKED_KEYWORDS.length} עם נתונים)`} rows={trackedRows.map((r) => [`${r.keys[0]} ← ${tracked.get(r.keys[0] ?? "")}`, num(r.clicks), num(r.impressions), pct(r.ctr), r.position.toFixed(1)])} />
          </>
        ) : <Empty text="אין נתוני SEO להצגה עד חיבור הרשאת Search Console API. לא מוצגים מספרים מדומים." />}
      </Section>

      <Section title="3. מכירות והמרות מגוגל">
        {ga4.configured && !ga4.error ? (
          <Cards items={[
            ["לקוחות מגוגל (sessions אורגני)", num(ga4.organicSessions), delta(ga4.organicSessions, ga4.previous.sessions)],
            ["משתמשים מגוגל", num(ga4.organicUsers), ""],
            ["לחצו על הזמנה (לא הזמנה!)", num(ga4.orderClicks), ""],
            ["התחילו תשלום", num(ga4.checkoutStarts), ""],
            ["השלימו הזמנה בפועל", num(ga4.purchases), delta(ga4.purchases, ga4.previous.purchases)],
            ["שווי הזמנות מגוגל", ils(ga4.revenue), delta(ga4.revenue, ga4.previous.revenue)],
            ["שיעור המרה", pct(conversionRate), "הזמנות / כניסות מגוגל"],
            ["הכנסה ממוצעת להזמנה", ils(avgOrder), ""],
            ["לחיצות WhatsApp / טלפון", `${num(ga4.whatsappClicks)} / ${num(ga4.phoneClicks)}`, ""],
          ]} />
        ) : <Empty text="אירועי ההמרה נשלחים ל-GA4 מהאתר, אבל קריאת הנתונים חסרה הרשאת GA4 Data API. עד אז לא מוצגים מספרי מכירות." />}
      </Section>

      <Section title="4. המלצות AI מבוססות נתונים">
        {recommendations.length ? (
          <ul className="space-y-4">{recommendations.map((r) => (
            <li key={r.title} className="text-ash">
              <span className="text-bone font-bold">{r.title}</span> · חשיבות {r.importance}
              <br />{r.explanation}<br /><span className="text-bone">פעולה:</span> {r.action}
            </li>))}</ul>
        ) : <Empty text="אין המלצות — נדרשים נתוני Search Console אמיתיים. המערכת לא ממציאה הזדמנויות." />}
      </Section>

      <Section title="5. ביצוע SEO מהאדמין">
        <p className="text-ash mb-4">בחר עמוד דימונה, ערוך Title / Description / H1 / תוכן / FAQ / קישורים פנימיים (נתיבים מופרדים בפסיק). טיוטה = Preview בלבד. פרסום רק בלחיצה מפורשת על אישור ופרסום.</p>
        <form action={saveSeoOverride} className="grid gap-3 sm:grid-cols-2">
          <label className="text-ash grid gap-1">עמוד
            <select name="path" className="bg-ink text-bone rounded border border-white/15 p-3">
              {DIMONA_PAGES.map((p) => <option key={p.slug} value={dimonaPath(p.slug)}>{dimonaPath(p.slug)} — {p.h1}</option>)}
            </select>
          </label>
          <Field name="title" label="Title חדש" />
          <Field name="description" label="Meta Description" />
          <Field name="h1" label="H1 חדש" />
          <Field name="intro" label="תוכן פתיחה" />
          <Field name="faqQ" label="שאלה חדשה ל-FAQ" />
          <Field name="faqA" label="תשובה" />
          <Field name="internalLinks" label="קישורים פנימיים (למשל /dimona/grill,/menu)" />
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button name="intent" value="draft" className="rounded-full border border-white/25 px-5 py-3 font-bold">שמור טיוטה / Preview</button>
            <button name="intent" value="publish" className="rounded-full bg-emerald-500 px-5 py-3 font-black text-black">אישור ידני ופרסום</button>
          </div>
        </form>
        {overrides.length ? <ul className="text-ash mt-4 space-y-1">{overrides.slice(0, 10).map((o) => <li key={`${o.path}-${o.status}`}>{o.path} — {o.status === "published" ? "פורסם ✅" : "טיוטה"} {o.title ? `· ${o.title}` : ""}</li>)}</ul> : null}
      </Section>

      <Section title="6. מתחרים מקומיים בדימונה">
        <ul className="text-ash space-y-2">{COMPETITORS.map((c) => (
          <li key={c.name}><span className="text-bone font-bold">{c.name}</span> · ביטויים משותפים: {c.sharedKeywords.join(", ")}<br />{c.note}</li>
        ))}</ul>
      </Section>

      <Section title="7. אוטומציות">
        <p className="text-ash">דוח שבועי בקרון <code>/api/cron/growth</code> (שני 06:00 UTC), התראות ירידת חשיפות/דירוג, תקלת חיבור והזדמנויות חדשות נשמרות ומוצגות כאן.</p>
        <p className="text-ash mt-2">{lastReport ? `דוח אחרון: ${new Date(reportDetails.generatedAt ?? lastReport.createdAt).toLocaleString("he-IL")}${reportDetails.alerts?.length ? ` · התראות: ${reportDetails.alerts.join(" | ")}` : " · בלי התראות"}` : "טרם רץ דוח שבועי."}</p>
      </Section>

      <Section title="מעקב">
        <p className="text-ash">35 עמודי sitemap · {TRACKED_KEYWORDS.length} ביטויי דימונה · {DIMONA_PAGES.length} עמודי נחיתה ניתנים לעריכה.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6"><h2 className="text-bone mb-4 text-2xl leading-none">{title}</h2>{children}</section>;
}
function Empty({ text }: { text: string }) { return <p className="text-ash leading-relaxed">{text}</p>; }
function Field({ name, label }: { name: string; label: string }) {
  return <label className="text-ash grid gap-1">{label}<input name={name} className="bg-ink text-bone rounded border border-white/15 p-3" /></label>;
}
function Cards({ items }: { items: [string, string, string][] }) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{items.map(([label, value, sub]) => (
    <div key={label} className="border-bone/12 rounded border p-4"><p className="text-ash text-sm">{label}</p><p className="text-bone mt-1 text-3xl font-black">{value}</p>{sub ? <p className="text-ash text-sm">{sub}</p> : null}</div>
  ))}</div>;
}
function Chart({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="mt-6"><h3 className="text-bone font-bold">{title}</h3>
      <div className="mt-2 flex h-28 items-end gap-1 overflow-x-auto" role="img" aria-label={title}>
        {data.map((d, i) => <div key={i} title={`${d.label}: ${d.value}`} className="min-w-3 flex-1 rounded-t bg-emerald-400/80" style={{ height: `${Math.max(3, (d.value / max) * 100)}%` }} />)}
      </div>
      <p className="text-ash text-xs">{data[0]?.label} ← {data[data.length - 1]?.label}</p>
    </div>
  );
}
function Table({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <div className="mt-6"><h3 className="text-bone font-bold">{title}</h3>
      {rows.length === 0 ? <Empty text="אין נתונים בתקופה זו." /> : (
        <div className="mt-2 overflow-x-auto"><table className="w-full text-start text-[0.9rem]">
          <thead><tr className="text-ash">{["ביטוי / עמוד", "קליקים", "חשיפות", "CTR", "מיקום"].map((h) => <th key={h} className="py-2 pe-3 text-start">{h}</th>)}</tr></thead>
          <tbody className="text-bone">{rows.map((row) => <tr key={row.join("|")} className="border-bone/10 border-t">{row.map((cell, i) => <td key={i} className="max-w-64 truncate py-2 pe-3">{cell}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}
