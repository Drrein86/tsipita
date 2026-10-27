import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { previewDatabaseProblem } from "@/lib/prisma";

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
