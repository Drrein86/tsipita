import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { isPreviewDemoMode, previewDatabaseProblem, runtimeDatabaseUrl } from "@/lib/prisma";

const PROD = "postgresql://user:secret@db.example/tsipita";
const PREVIEW = "postgresql://user:secret@db.example/tsipita_preview";
const fingerprint = createHash("sha256").update(PROD).digest("hex");

describe("preview database guard", () => {
  it("does nothing outside preview", () => {
    expect(previewDatabaseProblem({ VERCEL_ENV: "production", DATABASE_URL: PROD, PRODUCTION_DATABASE_SHA256: fingerprint })).toBeNull();
    expect(previewDatabaseProblem({ VERCEL_ENV: "development", DATABASE_URL: PROD })).toBeNull();
  });

  it("refuses preview when the fingerprint is missing", () => {
    expect(previewDatabaseProblem({ VERCEL_ENV: "preview", DATABASE_URL: PREVIEW })).toMatch(/PRODUCTION_DATABASE_SHA256/);
  });

  it("refuses preview when DATABASE_URL is the production database", () => {
    expect(
      previewDatabaseProblem({
        VERCEL_ENV: "preview",
        DATABASE_URL: PROD,
        PRODUCTION_DATABASE_SHA256: fingerprint,
      }),
    ).toMatch(/הייצור/);
  });

  it("allows preview against a different database", () => {
    expect(
      previewDatabaseProblem({
        VERCEL_ENV: "preview",
        DATABASE_URL: PREVIEW,
        PRODUCTION_DATABASE_SHA256: fingerprint,
      }),
    ).toBeNull();
  });
});

describe("preview demo mode", () => {
  it("is on when preview has no safe database, so pages render from seed", () => {
    expect(isPreviewDemoMode({ VERCEL_ENV: "preview", DATABASE_URL: PROD })).toBe(true);
    expect(isPreviewDemoMode({ VERCEL_ENV: "preview" })).toBe(true);
    expect(
      isPreviewDemoMode({ VERCEL_ENV: "preview", DATABASE_URL: PROD, PRODUCTION_DATABASE_SHA256: fingerprint }),
    ).toBe(true);
  });

  it("is off with a separate preview database and outside preview", () => {
    expect(
      isPreviewDemoMode({ VERCEL_ENV: "preview", DATABASE_URL: PREVIEW, PRODUCTION_DATABASE_SHA256: fingerprint }),
    ).toBe(false);
    expect(isPreviewDemoMode({ VERCEL_ENV: "production", DATABASE_URL: PROD })).toBe(false);
    expect(isPreviewDemoMode({ VERCEL_ENV: "development" })).toBe(false);
  });
});

describe("runtimeDatabaseUrl", () => {
  it("adds pgbouncer=true on the transaction pooler port", () => {
    const url = runtimeDatabaseUrl("postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:6543/postgres");
    expect(new URL(url).searchParams.get("pgbouncer")).toBe("true");
    expect(new URL(url).port).toBe("6543");
  });

  it("leaves a session-pooler URL unchanged", () => {
    const input = "postgresql://u:p@aws-0-eu-west-1.pooler.supabase.com:5432/postgres";
    expect(runtimeDatabaseUrl(input)).toBe(input);
  });
});
