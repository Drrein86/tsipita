import { googleCredentialsConfigured, googleToken, GA_SCOPE } from "./google-auth";

/** GA4 Data API, read-only. Property created 2026-12-29 for tzipita.com.
 * Funnel is Google Organic only (sessionDefaultChannelGroup=Organic Search, sessionSource=google).
 * order_click is a click, purchase is a completed order — never conflated. */
export const GA4_PROPERTY_ID = process.env.GA4_PROPERTY_ID ?? "571989942";
export const GA4_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? process.env.NEXT_PUBLIC_GA_ID ?? null;

export interface Ga4Data {
  configured: boolean;
  tagConfigured: boolean;
  error?: string;
  checkedAt: string;
  organicSessions: number;
  organicUsers: number;
  orderClicks: number;
  whatsappClicks: number;
  phoneClicks: number;
  checkoutStarts: number;
  purchases: number;
  revenue: number;
  daily: { date: string; sessions: number; users: number }[];
  previous: { sessions: number; purchases: number; revenue: number };
}

interface GaRow { dimensionValues?: { value: string }[]; metricValues?: { value: string }[] }

const organicFilter = {
  andGroup: {
    expressions: [
      { filter: { fieldName: "sessionDefaultChannelGroup", stringFilter: { matchType: "EXACT", value: "Organic Search" } } },
      { filter: { fieldName: "sessionSource", stringFilter: { matchType: "EXACT", value: "google" } } },
    ],
  },
};

async function report(token: string, body: Record<string, unknown>): Promise<GaRow[]> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY_ID}:runReport`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`GA4 ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { rows?: GaRow[] }).rows ?? [];
}

const num = (row: GaRow, i: number) => Number(row.metricValues?.[i]?.value ?? 0);

/**
 * Inclusive GA4 date ranges of exactly `rangeDays` days each, back to back
 * with no overlap and no gap: for 28 days, current is 27daysAgo..today and
 * previous is 55daysAgo..28daysAgo. (The old `28daysAgo..today` spanned 29
 * days and overlapped the previous period by one.)
 */
export function ga4DateRanges(rangeDays = 28): {
  current: { startDate: string; endDate: string };
  previous: { startDate: string; endDate: string };
} {
  const days = Math.max(1, Math.floor(rangeDays));
  return {
    current: { startDate: `${days - 1}daysAgo`, endDate: "today" },
    previous: { startDate: `${days * 2 - 1}daysAgo`, endDate: `${days}daysAgo` },
  };
}

export async function fetchGa4Data(rangeDays = 28): Promise<Ga4Data> {
  const base: Ga4Data = {
    configured: false, tagConfigured: Boolean(GA4_MEASUREMENT_ID), checkedAt: new Date().toISOString(),
    organicSessions: 0, organicUsers: 0, orderClicks: 0, whatsappClicks: 0, phoneClicks: 0,
    checkoutStarts: 0, purchases: 0, revenue: 0, daily: [], previous: { sessions: 0, purchases: 0, revenue: 0 },
  };
  if (!googleCredentialsConfigured()) return base;
  try {
    const token = await googleToken(GA_SCOPE);
    if (!token) return base;
    const { current: cur, previous: prev } = ga4DateRanges(rangeDays);
    const [dailyRows, totalsRows, eventRows, prevRows, prevEventRows] = await Promise.all([
      report(token, { dateRanges: [cur], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "totalUsers" }], dimensionFilter: organicFilter, orderBys: [{ dimension: { dimensionName: "date" } }] }),
      // Users for the whole period in one query: summing daily users would
      // count a returning visitor once per day they came back.
      report(token, { dateRanges: [cur], metrics: [{ name: "totalUsers" }], dimensionFilter: organicFilter }),
      report(token, {
        dateRanges: [cur], dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }, { name: "purchaseRevenue" }, { name: "transactions" }],
        dimensionFilter: { andGroup: { expressions: [organicFilter, { filter: { fieldName: "eventName", inListFilter: { values: ["order_click", "whatsapp_click", "phone_click", "begin_checkout", "purchase"] } } }] } },
      }),
      report(token, { dateRanges: [prev], metrics: [{ name: "sessions" }], dimensionFilter: organicFilter }),
      report(token, {
        dateRanges: [prev], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }, { name: "purchaseRevenue" }, { name: "transactions" }],
        dimensionFilter: { andGroup: { expressions: [organicFilter, { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "purchase" } } }] } },
      }),
    ]);
    const daily = dailyRows.map((r) => ({ date: r.dimensionValues?.[0]?.value ?? "", sessions: num(r, 0), users: num(r, 1) }));
    const byEvent = new Map(eventRows.map((r) => [r.dimensionValues?.[0]?.value ?? "", r]));
    const purchase = byEvent.get("purchase");
    return {
      ...base, configured: true, daily,
      organicSessions: daily.reduce((s, d) => s + d.sessions, 0),
      organicUsers: totalsRows[0] ? num(totalsRows[0], 0) : 0,
      orderClicks: byEvent.has("order_click") ? num(byEvent.get("order_click")!, 0) : 0,
      whatsappClicks: byEvent.has("whatsapp_click") ? num(byEvent.get("whatsapp_click")!, 0) : 0,
      phoneClicks: byEvent.has("phone_click") ? num(byEvent.get("phone_click")!, 0) : 0,
      checkoutStarts: byEvent.has("begin_checkout") ? num(byEvent.get("begin_checkout")!, 0) : 0,
      // Completed orders are GA4 transactions (deduplicated by
      // transaction_id), not raw purchase-event counts.
      purchases: purchase ? num(purchase, 2) : 0,
      revenue: purchase ? num(purchase, 1) : 0,
      previous: {
        sessions: prevRows[0] ? num(prevRows[0], 0) : 0,
        purchases: prevEventRows[0] ? num(prevEventRows[0], 2) : 0,
        revenue: prevEventRows[0] ? num(prevEventRows[0], 1) : 0,
      },
    };
  } catch (error) {
    return { ...base, configured: true, error: error instanceof Error ? error.message : "GA4 error" };
  }
}
