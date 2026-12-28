import { createHash, timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

import { syncMenuFromSeed } from "@/lib/db/menu-sync";
import { log } from "@/lib/log";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One-time endpoint for the owner-approved Excel menu sync (2026-12-28).
// Only the SHA-256 of the bearer token lives in code; the route is removed
// immediately after the sync runs. The admin button remains the normal path.
const TOKEN_SHA256 = "f2a12476f9cef4a29d5647227b643eedf776c21f4d72955c76fe7a049a9a7a71";

function authorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const digest = createHash("sha256").update(header.slice(7)).digest();
  const expected = Buffer.from(TOKEN_SHA256, "hex");
  return digest.length === expected.length && timingSafeEqual(digest, expected);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return new Response("unauthorized", { status: 401 });
  if (!isDatabaseConfigured()) return new Response("database not configured", { status: 503 });
  try {
    const result = await syncMenuFromSeed(getPrisma());
    revalidatePath("/", "layout");
    log.info("menu.sync_once", result);
    return Response.json({ ok: true, ...result });
  } catch (error) {
    log.error("menu.sync_once_failed", { error: error instanceof Error ? error.message : String(error) });
    return new Response("error", { status: 500 });
  }
}
