import "server-only";

import { createHash } from "node:crypto";

import { PrismaClient } from "@prisma/client";

/**
 * One client per server instance. On Vercel, DATABASE_URL should be the
 * pooled connection string (e.g. Neon's `-pooler` host) so many concurrent
 * function instances share a small number of real connections.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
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

export function getPrisma(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new DatabaseNotConfiguredError();
  }
  const previewProblem = previewDatabaseProblem();
  if (previewProblem) {
    throw new Error(previewProblem);
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({ log: ["error"] });
  }
  return globalForPrisma.prisma;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "DatabaseNotConfiguredError";
  }
}
