import "server-only";

import type { Prisma } from "@prisma/client";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { can, type Permission } from "@/lib/auth/permissions";
import {
  createSession,
  revokeSessionByToken,
  SESSION_ABSOLUTE_SECONDS,
  validateSession,
  type SessionUser,
} from "@/lib/auth/session-core";
import { log } from "@/lib/log";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

const SECURE = process.env.NODE_ENV === "production";
/** `__Host-` binds the cookie to this exact host over HTTPS, with path=/. */
export const COOKIE_NAME = SECURE ? "__Host-tsipita_admin" : "tsipita_admin";

export async function clientIp(): Promise<string> {
  const list = await headers();
  return (
    list.get("x-real-ip") ??
    list.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

export async function startAdminSession(userId: string): Promise<void> {
  const userAgent = (await headers()).get("user-agent");
  const { token } = await createSession(getPrisma(), userId, userAgent);
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: SECURE,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_ABSOLUTE_SECONDS,
  });
}

export async function endAdminSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (isDatabaseConfigured()) await revokeSessionByToken(getPrisma(), token).catch(() => undefined);
  store.delete(COOKIE_NAME);
}

/** The signed-in admin for this request, or null. Re-checked against the database every time. */
export const getAdminUser = cache(async (): Promise<SessionUser | null> => {
  if (!isDatabaseConfigured()) return null;
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const result = await validateSession(getPrisma(), token);
    return result?.user ?? null;
  } catch (error) {
    log.error("auth.session_check_failed", { error: error instanceof Error ? error : String(error) });
    return null;
  }
});

/** Page guard. Hiding UI is never the control — every action re-checks too. */
export async function requireAdmin(permission: Permission = "orders.view"): Promise<SessionUser> {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login");
  if (!can(user.role, permission)) redirect("/admin?denied=1");
  return user;
}

export type AdminGuard = { ok: true; user: SessionUser } | { ok: false; error: string };

/** Server Action guard: reports instead of redirecting. */
export async function assertAdmin(permission: Permission): Promise<AdminGuard> {
  if (!isDatabaseConfigured()) return { ok: false, error: "מסד הנתונים לא מוגדר בשרת" };
  const user = await getAdminUser();
  if (!user) return { ok: false, error: "ההרשאה פגה. נא להתחבר מחדש." };
  if (!can(user.role, permission)) return { ok: false, error: "אין לך הרשאה לפעולה הזו" };
  return { ok: true, user };
}

/** Records a sensitive admin action. Never stores secrets or full customer records. */
export async function audit(
  user: SessionUser,
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    await getPrisma().auditLog.create({
      data: {
        actorId: user.id,
        actorEmail: user.email,
        action,
        entityType,
        entityId,
        details: details as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (error) {
    log.error("audit.write_failed", { action, error: error instanceof Error ? error : String(error) });
  }
}
