import "server-only";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const COOKIE_NAME = "tsipita_admin";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

function getPassword(): string | null {
  const value = process.env.ADMIN_PASSWORD;
  return value && value.length >= 8 ? value : null;
}

function getSecret(): string | null {
  const value = process.env.ADMIN_SESSION_SECRET;
  return value && value.length >= 16 ? value : null;
}

/**
 * The admin area stays locked until both secrets are configured. There is no
 * fallback password, so a fresh deployment can't be opened by guessing.
 */
export function isAdminConfigured(): boolean {
  return getPassword() !== null && getSecret() !== null;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function verifyPassword(candidate: string): boolean {
  const password = getPassword();
  if (!password) return false;
  return safeEqual(candidate, password);
}

/** `<sessionId>.<expiresAt>.<hmac>` — stateless, tamper-evident, time limited. */
function createToken(secret: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${randomUUID()}.${expiresAt}`;
  return `${payload}.${sign(payload, secret)}`;
}

function isTokenValid(token: string | undefined, secret: string): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [sessionId, expiresAt, signature] = parts;
  const payload = `${sessionId}.${expiresAt}`;
  if (!safeEqual(signature, sign(payload, secret))) return false;

  const expiry = Number.parseInt(expiresAt, 10);
  return Number.isFinite(expiry) && expiry * 1000 > Date.now();
}

export async function startAdminSession(): Promise<void> {
  const secret = getSecret();
  if (!secret) throw new Error("ADMIN_SESSION_SECRET is not configured");

  const store = await cookies();
  store.set(COOKIE_NAME, createToken(secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function endAdminSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const secret = getSecret();
  if (!secret) return false;
  const store = await cookies();
  return isTokenValid(store.get(COOKIE_NAME)?.value, secret);
}

/**
 * Guard for every admin page and every admin Server Action. Authorisation is
 * re-checked on the server on each call — hiding UI is never the control.
 */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdminAuthenticated())) {
    redirect("/admin/login");
  }
}

/** Action-side guard that reports instead of redirecting. */
export async function assertAdmin(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!isAdminConfigured()) {
    return { ok: false, error: "אזור הניהול לא הוגדר בשרת" };
  }
  if (!(await isAdminAuthenticated())) {
    return { ok: false, error: "ההרשאה פגה. נא להתחבר מחדש." };
  }
  return { ok: true };
}
