import { randomUUID } from "node:crypto";

import type { NextRequest } from "next/server";

import { signTestPayload, testPaymentsAllowed } from "@/lib/payments/test-provider";

export const dynamic = "force-dynamic";

/**
 * TEST-ONLY hosted "payment page" for the test double. Returns 404 unless test
 * payments are explicitly enabled outside production. It posts a signed
 * callback to our real webhook endpoint, exactly as a provider would, and then
 * sends the browser back — the redirect itself proves nothing.
 */

function sameOrigin(target: string | null, request: NextRequest): string | null {
  if (!target) return null;
  try {
    const url = new URL(target, request.url);
    return url.origin === new URL(request.url).origin ? url.toString() : null;
  } catch {
    return null;
  }
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export async function GET(request: NextRequest) {
  if (!testPaymentsAllowed()) return new Response("not found", { status: 404 });
  const params = request.nextUrl.searchParams;
  const amount = Number(params.get("amount") ?? 0);
  const fields = ["pid", "ppid", "amount", "ok", "fail"]
    .map((key) => `<input type="hidden" name="${key}" value="${escape(params.get(key) ?? "")}">`)
    .join("");
  const html = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>סימולטור תשלום</title>
<style>body{font-family:system-ui;max-width:28rem;margin:3rem auto;padding:1rem}button{font:inherit;padding:.75rem 1.25rem;margin:.25rem;border-radius:.5rem;border:1px solid #111;cursor:pointer}</style></head>
<body><h1>סימולטור תשלום לבדיקות</h1><p>לא מתבצע חיוב אמיתי. סכום: ₪${(amount / 100).toFixed(2)}</p>
<form method="post">${fields}
<button name="state" value="succeeded" data-testid="pay-approve">אישור תשלום</button>
<button name="state" value="failed" data-testid="pay-decline">דחיית תשלום</button>
<button name="state" value="cancelled" data-testid="pay-cancel">ביטול</button>
</form></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!testPaymentsAllowed()) return new Response("not found", { status: 404 });
  const form = await request.formData();
  const state = String(form.get("state") ?? "");
  if (!["succeeded", "failed", "cancelled"].includes(state)) return new Response("bad request", { status: 400 });

  const ppid = String(form.get("ppid") ?? "");
  const body = JSON.stringify({
    eventId: randomUUID(),
    paymentId: String(form.get("pid") ?? ""),
    providerPaymentId: ppid,
    transactionId: `txn_${ppid}`,
    state,
    amountAgorot: Number(form.get("amount") ?? 0),
    currency: "ILS",
  });

  await fetch(new URL("/api/payments/test/webhook", request.url), {
    method: "POST",
    headers: { "content-type": "application/json", "x-test-signature": signTestPayload(body) },
    body,
    cache: "no-store",
  });

  const back = sameOrigin(String(form.get(state === "succeeded" ? "ok" : "fail") ?? ""), request) ?? new URL("/", request.url);
  return Response.redirect(back, 303);
}
