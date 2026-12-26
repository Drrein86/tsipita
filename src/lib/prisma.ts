import "server-only";

import { createHash } from "node:crypto";

import { PrismaClient } from "@prisma/client";

/**
 * One client per server instance. On Vercel, DATABASE_URL is the Supabase
 * transaction-pooler URI (port 6543). Prepared statements are disabled for
 * that port. Migrations use session mode (5432) and are not run here.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Supabase transaction mode (port 6543) rejects Postgres prepared statements.
 * Prisma only turns them off when the URL has pgbouncer=true.
 */
export function runtimeDatabaseUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.port === "6543") {
    parsed.searchParams.set("pgbouncer", "true");
  }
  return parsed.toString();
}

/**
 * Preview must not open the production database. The production URL itself is
 * not stored: set PRODUCTION_DATABASE_SHA256 to sha256(production DATABASE_URL).
 * A match, or a missing fingerprint, refuses the connection.
 */
type DatabaseEnv = {
  VERCEL_ENV?: string;
  DATABASE_URL?: string;
  PRODUCTION_DATABASE_SHA256?: string;
};

export function previewDatabaseProblem(
  env: DatabaseEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    PRODUCTION_DATABASE_SHA256: process.env.PRODUCTION_DATABASE_SHA256,
  },
): string | null {
  if (env.VERCEL_ENV !== "preview") return null;
  const url = env.DATABASE_URL?.trim();
  if (!url) return "לסביבת Preview אין DATABASE_URL";
  const fingerprint = env.PRODUCTION_DATABASE_SHA256?.trim().toLowerCase();
  if (!fingerprint || !/^[a-f0-9]{64}$/.test(fingerprint)) {
    return "ב-Preview חובה PRODUCTION_DATABASE_SHA256 (sha256 של כתובת הייצור) כדי לסרב להתחבר למסד החי";
  }
  const actual = createHash("sha256").update(url).digest("hex");
  if (actual === fingerprint) {
    return "סביבת Preview מצביעה על מסד הייצור. החיבור נחסם.";
  }
  return null;
}

/**
 * Preview without a safe, separate database runs as a read-only demo:
 * pages render from the seed data in code and orders are refused, so a
 * preview link can be shared for review without ever touching production.
 */
export function isPreviewDemoMode(env?: DatabaseEnv): boolean {
  const resolved = env ?? {
    VERCEL_ENV: process.env.VERCEL_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    PRODUCTION_DATABASE_SHA256: process.env.PRODUCTION_DATABASE_SHA256,
  };
  return resolved.VERCEL_ENV === "preview" && previewDatabaseProblem(resolved) !== null;
}

export function getPrisma(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new DatabaseNotConfiguredError();
  }
  const previewProblem = previewDatabaseProblem();
  if (previewProblem) {
    throw new Error(previewProblem);
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: ["error"],
      datasourceUrl: runtimeDatabaseUrl(url),
    });
  }
  return globalForPrisma.prisma;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseNotConfiguredError";
  }
}
