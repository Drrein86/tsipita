import { createSign } from "node:crypto";

import type { GscRow } from "./analysis";

/**
 * Google Search Console API client (server-only).
 * Auth options, in order:
 * 1. Service account: GOOGLE_SERVICE_ACCOUNT_EMAIL + GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY
 *    (the service account must be added as a user on the Search Console property).
 * 2. OAuth refresh token: GOOGLE_OAUTH_CLIENT_ID + GOOGLE_OAUTH_CLIENT_SECRET +
 *    GOOGLE_OAUTH_REFRESH_TOKEN (scope webmasters.readonly).
 * Property: GSC_SITE_URL, default sc-domain:tzipita.com.
 * When nothing is configured this returns { configured: false } — the dashboard
 * shows an empty state, never invented numbers.
 */
export interface GscData {
  configured: boolean;
  error?: string;
  queries: GscRow[];
  pages: GscRow[];
  rangeDays: number;
}

const SITE_URL = process.env.GSC_SITE_URL ?? "sc-domain:tzipita.com";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

async function serviceAccountToken(): Promise<string | null> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  if (!email || !rawKey) return null;
  const key = rawKey.replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: email,
      scope: SCOPE,
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = signer.sign(key).toString("base64url");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claims}.${signature}`,
    }),
  });
  if (!response.ok) throw new Error(`Google token ${response.status}`);
  const json = (await response.json()) as { access_token?: string };
  return json.access_token ?? null;
}

async function oauthToken(): Promise<string | null> {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_OAUTH_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!response.ok) throw new Error(`Google OAuth ${response.status}`);
  const json = (await response.json()) as { access_token?: string };
  return json.access_token ?? null;
}

export function gscConfigured(): boolean {
  return Boolean(
    (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY) ||
      (process.env.GOOGLE_OAUTH_CLIENT_ID &&
        process.env.GOOGLE_OAUTH_CLIENT_SECRET &&
        process.env.GOOGLE_OAUTH_REFRESH_TOKEN),
  );
}

async function queryAnalytics(
  token: string,
  dimension: "query" | "page",
  startDate: string,
  endDate: string,
): Promise<GscRow[]> {
  const response = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE_URL)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        startDate,
        endDate,
        dimensions: [dimension],
        rowLimit: 250,
        dataState: "final",
      }),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error(`Search Console ${response.status}`);
  const json = (await response.json()) as { rows?: GscRow[] };
  return json.rows ?? [];
}

export async function fetchGscData(rangeDays = 28): Promise<GscData> {
  if (!gscConfigured()) return { configured: false, queries: [], pages: [], rangeDays };
  try {
    const token = (await serviceAccountToken()) ?? (await oauthToken());
    if (!token) return { configured: false, queries: [], pages: [], rangeDays };
    // GSC data lags ~2-3 days; end 3 days ago to avoid partial rows.
    const end = new Date(Date.now() - 3 * 86400000);
    const start = new Date(end.getTime() - (rangeDays - 1) * 86400000);
    const fmt = (date: Date) => date.toISOString().slice(0, 10);
    const [queries, pages] = await Promise.all([
      queryAnalytics(token, "query", fmt(start), fmt(end)),
      queryAnalytics(token, "page", fmt(start), fmt(end)),
    ]);
    return { configured: true, queries, pages, rangeDays };
  } catch (error) {
    return {
      configured: true,
      error: error instanceof Error ? error.message : "Search Console error",
      queries: [],
      pages: [],
      rangeDays,
    };
  }
}
