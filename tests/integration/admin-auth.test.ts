import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hashPassword } from "@/lib/auth/password";
import {
  adminSetupState,
  authenticate,
  createSession,
  revokeAllSessions,
  revokeSessionByToken,
  SESSION_IDLE_SECONDS,
  validateSession,
} from "@/lib/auth/session-core";

import { db, resetDatabase } from "../support/db";

beforeEach(resetDatabase);
afterEach(() => vi.unstubAllEnvs());
afterAll(() => db.$disconnect());

async function user(role: "OWNER" | "MANAGER" | "STAFF" = "STAFF", isActive = true) {
  return db.adminUser.create({
    data: { email: `${role.toLowerCase()}@example.test`, name: role, role, isActive, passwordHash: await hashPassword("letters4and5digits") },
  });
}

describe("first owner", () => {
  it("is created from the server env only while there are no users", async () => {
    vi.stubEnv("ADMIN_EMAIL", "boss@example.test");
    vi.stubEnv("ADMIN_PASSWORD", "bootstrap-pass-123");
    expect(await adminSetupState(db)).toBe("bootstrap");

    const wrong = await authenticate(db, { email: "boss@example.test", password: "nope", ip: "1.1.1.1" });
    expect(wrong).toEqual({ ok: false, reason: "invalid" });

    const first = await authenticate(db, { email: "boss@example.test", password: "bootstrap-pass-123", ip: "1.1.1.1" });
    expect(first).toMatchObject({ ok: true, bootstrapped: true, user: { role: "OWNER" } });
    expect(await adminSetupState(db)).toBe("ready");

    const stored = await db.adminUser.findFirstOrThrow();
    expect(stored.passwordHash).not.toContain("bootstrap-pass-123");
  });

  it("cannot be used to add a second owner later", async () => {
    await user("STAFF");
    vi.stubEnv("ADMIN_EMAIL", "intruder@example.test");
    vi.stubEnv("ADMIN_PASSWORD", "bootstrap-pass-123");
    const result = await authenticate(db, { email: "intruder@example.test", password: "bootstrap-pass-123", ip: "1.1.1.2" });
    expect(result.ok).toBe(false);
    expect(await db.adminUser.count()).toBe(1);
  });

  it("reports missing setup when there is no user and no env", async () => {
    vi.stubEnv("ADMIN_EMAIL", "");
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(await adminSetupState(db)).toBe("missing");
  });
});

describe("login", () => {
  it("accepts the right password and rejects the wrong one", async () => {
    await user("MANAGER");
    expect(await authenticate(db, { email: "MANAGER@example.test", password: "letters4and5digits", ip: "2.2.2.2" })).toMatchObject({
      ok: true,
      user: { role: "MANAGER" },
    });
    expect(await authenticate(db, { email: "manager@example.test", password: "wrong-pass-1", ip: "2.2.2.2" })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("gives the same answer for an unknown email as for a wrong password", async () => {
    expect(await authenticate(db, { email: "ghost@example.test", password: "whatever-123", ip: "2.2.2.3" })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("locks an email after five wrong passwords, even with the right one", async () => {
    await user("STAFF");
    for (let i = 0; i < 5; i += 1) {
      await authenticate(db, { email: "staff@example.test", password: `wrong-${i}-pass`, ip: `3.3.3.${i}` });
    }
    const result = await authenticate(db, { email: "staff@example.test", password: "letters4and5digits", ip: "3.3.3.9" });
    expect(result).toEqual({ ok: false, reason: "rate_limited" });
  });

  it("accepts the env password for the owner after an env reset and re-hashes it", async () => {
    await user("OWNER");
    vi.stubEnv("ADMIN_EMAIL", "owner@example.test");
    vi.stubEnv("ADMIN_PASSWORD", "reset-pass-456");
    expect(await authenticate(db, { email: "owner@example.test", password: "reset-pass-456", ip: "5.5.5.5" })).toMatchObject({
      ok: true,
      user: { role: "OWNER" },
    });
    vi.stubEnv("ADMIN_PASSWORD", "");
    expect(await authenticate(db, { email: "owner@example.test", password: "reset-pass-456", ip: "5.5.5.6" })).toMatchObject({
      ok: true,
    });
  });

  it("does not let the env password into a non-owner account", async () => {
    await user("MANAGER");
    vi.stubEnv("ADMIN_EMAIL", "manager@example.test");
    vi.stubEnv("ADMIN_PASSWORD", "reset-pass-456");
    expect(await authenticate(db, { email: "manager@example.test", password: "reset-pass-456", ip: "5.5.5.7" })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("refuses a disabled user", async () => {
    await user("STAFF", false);
    expect(await authenticate(db, { email: "staff@example.test", password: "letters4and5digits", ip: "4.4.4.4" })).toEqual({
      ok: false,
      reason: "disabled",
    });
  });
});

describe("sessions", () => {
  it("a valid token identifies the user; a made-up one does not", async () => {
    const owner = await user("OWNER");
    const { token } = await createSession(db, owner.id, "vitest");
    expect((await validateSession(db, token))?.user).toMatchObject({ id: owner.id, role: "OWNER" });
    expect(await validateSession(db, "x".repeat(43))).toBeNull();
    expect(await validateSession(db, undefined)).toBeNull();
  });

  it("logout revokes the session on the server", async () => {
    const owner = await user("OWNER");
    const { token } = await createSession(db, owner.id, null);
    await revokeSessionByToken(db, token);
    expect(await validateSession(db, token)).toBeNull();
  });

  it("expires after inactivity", async () => {
    const owner = await user("OWNER");
    const { token } = await createSession(db, owner.id, null);
    await db.adminSession.updateMany({ data: { lastSeenAt: new Date(Date.now() - (SESSION_IDLE_SECONDS + 60) * 1000) } });
    expect(await validateSession(db, token)).toBeNull();
  });

  it("expires at the absolute limit", async () => {
    const owner = await user("OWNER");
    const { token } = await createSession(db, owner.id, null);
    await db.adminSession.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await validateSession(db, token)).toBeNull();
  });

  it("disabling a user or revoking all sessions logs them out everywhere", async () => {
    const staff = await user("STAFF");
    const a = await createSession(db, staff.id, null);
    const b = await createSession(db, staff.id, null);
    await revokeAllSessions(db, staff.id);
    expect(await validateSession(db, a.token)).toBeNull();
    expect(await validateSession(db, b.token)).toBeNull();

    const c = await createSession(db, staff.id, null);
    await db.adminUser.update({ where: { id: staff.id }, data: { isActive: false } });
    expect(await validateSession(db, c.token)).toBeNull();
  });

  it("stores only the token hash", async () => {
    const owner = await user("OWNER");
    const { token } = await createSession(db, owner.id, null);
    const stored = await db.adminSession.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);
    expect(JSON.stringify(stored)).not.toContain(token);
  });
});
