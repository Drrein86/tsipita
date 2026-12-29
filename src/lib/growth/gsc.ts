import type { GscRow } from "./analysis";
import { googleCredentialsConfigured, googleToken, GSC_SCOPE } from "./google-auth";

/** Search Console API, read-only. No credentials => configured:false, empty state, never invented numbers. */
export interface GscData {
  configured: boolean;
  error?: string;
  checkedAt: string;
  queries: GscRow[];
  pages: GscRow[];
  daily: GscRow[];
  previousQueries: GscRow[];
  previousPages: GscRow[];
  rangeDays: number;
  startDate: string;
  endDate: string;
}

const SITE_URL = process.env.GSC_SITE_URL ?? "sc-domain:tzipita.com";
export const gscConfigured = googleCredentialsConfigured;
const fmt = (d: Date) => d.toISOString().slice(0, 10);

async function query(token: string, dimension: string, start: string, end: string): Promise<GscRow[]> {
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE_URL)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ startDate: start, endDate: end, dimensions: [dimension], rowLimit: 1000, dataState: "final" }),
      cache: "no-store",
    },
  );
  if (!res.ok) throw new Error(`Search Console ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return ((await res.json()) as { rows?: GscRow[] }).rows ?? [];
}

export async function fetchGscData(rangeDays = 28): Promise<GscData> {
  const checkedAt = new Date().toISOString();
  const end = new Date(Date.now() - 3 * 86400000);
  const start = new Date(end.getTime() - (rangeDays - 1) * 86400000);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (rangeDays - 1) * 86400000);
  const base = { checkedAt, queries: [] as GscRow[], pages: [] as GscRow[], daily: [] as GscRow[], previousQueries: [] as GscRow[], previousPages: [] as GscRow[], rangeDays, startDate: fmt(start), endDate: fmt(end) };
  if (!gscConfigured()) return { configured: false, ...base };
  try {
    const token = await googleToken(GSC_SCOPE);
    if (!token) return { configured: false, ...base };
    const [queries, pages, daily, previousQueries, previousPages] = await Promise.all([
      query(token, "query", fmt(start), fmt(end)),
      query(token, "page", fmt(start), fmt(end)),
      query(token, "date", fmt(start), fmt(end)),
      query(token, "query", fmt(prevStart), fmt(prevEnd)),
      query(token, "page", fmt(prevStart), fmt(prevEnd)),
    ]);
    return { configured: true, ...base, queries, pages, daily: daily.sort((a, b) => (a.keys[0] ?? "").localeCompare(b.keys[0] ?? "")), previousQueries, previousPages };
  } catch (error) {
    return { configured: true, ...base, error: error instanceof Error ? error.message : "Search Console error" };
  }
}
