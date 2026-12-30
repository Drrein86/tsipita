import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

import type { AdminRole, PrismaClient } from "@prisma/client";

import { hashPassword, passwordProblem, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { hitRateLimit, rateLimitKey, resetRateLimit } from "@/lib/rate-limit";

/**
 * Admin sessions, kept in the database so logout and "disable user" take
 * effect immediately. The browser holds a random 256-bit token; the database
 * holds only its SHA-256, so a leaked table can't be replayed as cookies.
 */

export const SESSION_ABSOLUTE_SECONDS = 12 * 60 * 60;
export const SESSION_IDLE_SECONDS = 2 * 60 * 60;
const TOUCH_AFTER_SECONDS = 5 * 60;

export type SessionUser = { id: string; email: string; name: string; role: AdminRole };

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: PrismaClient,
  userId: string,
  userAgent: string | null,
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_ABSOLUTE_SECONDS * 1000);
  await db.adminSession.create({
    data: { tokenHash: hashToken(token), userId, expiresAt, userAgent: userAgent?.slice(0, 200) ?? null },
  });
  return { token, expiresAt };
}

export async function validateSession(
  db: PrismaClient,
  token: string | undefined,
): Promise<{ user: SessionUser; sessionId: string } | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const session = await db.adminSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || !session.user.isActive) return null;

  const now = Date.now();
  if (session.expiresAt.getTime() <= now) return null;
  if (now - session.lastSeenAt.getTime() > SESSION_IDLE_SECONDS * 1000) {
    await db.adminSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_AFTER_SECONDS * 1000) {
    await db.adminSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }

  const { id, email, name, role } = session.user;
  return { user: { id, email, name, role }, sessionId: session.id };
}

export async function revokeSessionByToken(db: PrismaClient, token: string | undefined): Promise<void> {
  if (!token) return;
  await db.adminSession.updateMany({
    where: { tokenHash: hashToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllSessions(db: PrismaClient, userId: string): Promise<void> {
  await db.adminSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export type LoginResult =
  | { ok: true; user: SessionUser; bootstrapped: boolean }
  | { ok: false; reason: "invalid" | "rate_limited" | "disabled" };

function bootstrapCredentials(): { email: string; password: string } | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password || passwordProblem(password)) return null;
  return { email, password };
}

/** True when nobody can log in yet and no bootstrap credentials are set. */
export async function adminSetupState(db: PrismaClient): Promise<"ready" | "bootstrap" | "missing"> {
  const users = await db.adminUser.count({ where: { isActive: true } });
  if (users > 0) return "ready";
  return bootstrapCredentials() ? "bootstrap" : "missing";
}

/**
 * Checks credentials. Limits: 5 tries per email and 20 per IP in 15 minutes.
 * The very first login may create the OWNER from ADMIN_EMAIL / ADMIN_PASSWORD,
 * and only while the user table is empty.
 */
export async function authenticate(
  db: PrismaClient,
  input: { email: string; password: string; ip: string },
): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase();
  const [byIp, byEmail] = await Promise.all([
    hitRateLimit(db, rateLimitKey("login-ip", input.ip), 20, 900),
    hitRateLimit(db, rateLimitKey("login-email", email), 5, 900),
  ]);
  if (!byIp.allowed || !byEmail.allowed) return { ok: false, reason: "rate_limited" };

  const user = await db.adminUser.findUnique({ where: { email } });

  if (!user) {
    const bootstrap = bootstrapCredentials();
    if (bootstrap && email === bootstrap.email && (await db.adminUser.count()) === 0) {
      const digest = (value: string) => createHash("sha256").update(value).digest();
      if (timingSafeEqual(digest(input.password), digest(bootstrap.password))) {
        const created = await db.adminUser.create({
          data: { email, name: "בעלים", passwordHash: await hashPassword(input.password), role: "OWNER" },
        });
        await resetRateLimit(db, rateLimitKey("login-email", email));
        return {
          ok: true,
          bootstrapped: true,
          user: { id: created.id, email: created.email, name: created.name, role: created.role },
        };
      }
    }
    await verifyAgainstDummy(input.password);
    return { ok: false, reason: "invalid" };
  }

  let valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid && user.isActive && user.role === "OWNER") {
    // Recovery: whoever controls the server env owns the site. If the owner
    // reset ADMIN_PASSWORD there, accept that exact password and re-hash it,
    // instead of locking them out with a stale database hash.
    const bootstrap = bootstrapCredentials();
    if (bootstrap && email === bootstrap.email) {
      const digest = (value: string) => createHash("sha256").update(value).digest();
      if (timingSafeEqual(digest(input.password), digest(bootstrap.password))) {
        await db.adminUser.update({
          where: { id: user.id },
          data: { passwordHash: await hashPassword(input.password) },
        });
        valid = true;
      }
    }
  }
  if (!valid) return { ok: false, reason: "invalid" };
  if (!user.isActive) return { ok: false, reason: "disabled" };

  await Promise.all([
    db.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    resetRateLimit(db, rateLimitKey("login-email", email)),
  ]);
  return {
    ok: true,
    bootstrapped: false,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}
