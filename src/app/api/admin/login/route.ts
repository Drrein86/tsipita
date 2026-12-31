import { NextResponse, type NextRequest } from "next/server";

import { audit, clientIp, startAdminSession } from "@/lib/auth";
import { authenticate } from "@/lib/auth/session-core";
import { log } from "@/lib/log";
import { getPrisma } from "@/lib/prisma";
import { readBodyLimited } from "@/lib/security/request-body";
import { loginSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** Email + password fit easily; anything bigger is not a login attempt. */
const MAX_BODY_BYTES = 8 * 1024;

/**
 * Admin login over a stable route instead of a Server Action.
 * A login page left open across a redeploy holds the previous deployment's
 * Server Action id, and submitting it fails with "Failed to find Server
 * Action" — a server error the admin cannot act on. This path does not
 * change between deployments, so a stale page can still sign in.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 403 });
  }

  // Content-Length is checked before the body is read into memory.
  const rawBody = await readBodyLimited(request, MAX_BODY_BYTES);
  if (rawBody === null) {
    return NextResponse.json({ ok: false, error: "בקשה לא תקינה" }, { status: 413 });
  }
  let body: unknown = null;
  try {
    body = JSON.parse(rawBody);
  } catch {
    body = null;
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "נא להזין מייל וסיסמה" }, { status: 400 });
  }

  let result;
  try {
    result = await authenticate(getPrisma(), { ...parsed.data, ip: await clientIp() });
  } catch (error) {
    log.error("auth.login_failed", { error: error instanceof Error ? error : String(error) });
    return NextResponse.json(
      { ok: false, error: "ההתחברות אינה זמינה כרגע. נסו שוב בעוד רגע." },
      { status: 503 },
    );
  }

  if (!result.ok) {
    log.warn("auth.login_rejected", { reason: result.reason });
    if (result.reason === "rate_limited") {
      return NextResponse.json(
        { ok: false, error: "יותר מדי ניסיונות. נא לנסות שוב בעוד 15 דקות." },
        { status: 429 },
      );
    }
    return NextResponse.json({ ok: false, error: "מייל או סיסמה שגויים" }, { status: 401 });
  }

  await startAdminSession(result.user.id);
  await audit(result.user, result.bootstrapped ? "auth.bootstrap_owner" : "auth.login", "AdminUser", result.user.id);
  return NextResponse.json({ ok: true });
}
