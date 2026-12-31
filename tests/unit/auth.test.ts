import { describe, expect, it } from "vitest";

import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { can } from "@/lib/auth/permissions";
import { hashToken } from "@/lib/auth/session-core";

describe("password hashing", () => {
  it("stores a salted scrypt hash, never the password", async () => {
    const hash = await hashPassword("correct horse 42");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash).not.toContain("correct horse");
    expect(await hashPassword("correct horse 42")).not.toBe(hash);
  });

  it("verifies the right password and rejects the wrong one", async () => {
    const hash = await hashPassword("correct horse 42");
    expect(await verifyPassword("correct horse 42", hash)).toBe(true);
    expect(await verifyPassword("correct horse 43", hash)).toBe(false);
  });

  it("rejects a malformed stored hash instead of throwing", async () => {
    expect(await verifyPassword("anything", "plain-text")).toBe(false);
  });

  it("rejects out-of-bounds scrypt parameters instead of running them", async () => {
    const salt = Buffer.alloc(16).toString("base64");
    const hash = Buffer.alloc(64).toString("base64");
    // Huge N (memory DoS), non-power-of-two N, absurd r/p, tiny salt/hash,
    // non-numeric parameters: all must fail fast, never reach scrypt.
    for (const stored of [
      `scrypt$${2 ** 30}$8$1$${salt}$${hash}`,
      `scrypt$32769$8$1$${salt}$${hash}`,
      `scrypt$32768$9999$1$${salt}$${hash}`,
      `scrypt$32768$8$9999$${salt}$${hash}`,
      `scrypt$32768$8$1$${Buffer.alloc(2).toString("base64")}$${hash}`,
      `scrypt$32768$8$1$${salt}$${Buffer.alloc(4).toString("base64")}`,
      `scrypt$abc$8$1$${salt}$${hash}`,
      `scrypt$-32768$8$1$${salt}$${hash}`,
    ]) {
      expect(await verifyPassword("anything", stored)).toBe(false);
    }
  });

  it("requires a reasonable password", () => {
    expect(passwordProblem("short1")).not.toBeNull();
    expect(passwordProblem("onlyletterslong")).not.toBeNull();
    expect(passwordProblem("letters4and5digits")).toBeNull();
  });
});

describe("sessions", () => {
  it("stores only a hash of the session token", () => {
    expect(hashToken("abc")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken("abc")).not.toBe(hashToken("abd"));
  });
});

describe("roles", () => {
  it("staff run orders but cannot change the menu, settings or users", () => {
    expect(can("STAFF", "orders.update")).toBe(true);
    expect(can("STAFF", "menu.edit")).toBe(false);
    expect(can("STAFF", "settings.edit")).toBe(false);
    expect(can("STAFF", "orders.refund")).toBe(false);
    expect(can("STAFF", "users.manage")).toBe(false);
  });

  it("managers run the restaurant but cannot manage users", () => {
    expect(can("MANAGER", "menu.edit")).toBe(true);
    expect(can("MANAGER", "orders.refund")).toBe(true);
    expect(can("MANAGER", "users.manage")).toBe(false);
    expect(can("MANAGER", "audit.view")).toBe(false);
  });

  it("owners can do everything", () => {
    expect(can("OWNER", "users.manage")).toBe(true);
    expect(can("OWNER", "audit.view")).toBe(true);
  });
});
