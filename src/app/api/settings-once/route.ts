import { createHash, timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

import { log } from "@/lib/log";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One-time endpoint for the owner-approved hours/delivery setup (2026-12-28).
// Only the SHA-256 of the bearer token lives in code; the route is removed
// immediately after it runs. The admin settings screen remains the normal path.
// Delivery fee / minimum / Nestea / meal prices are NOT touched: the owner
// has not set them yet.
const TOKEN_SHA256 =
  "7f703398706146d1a780166f61ac285dcf2094ccf859a4927b2b4497ddfb4e89";

function authorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const digest = createHash("sha256").update(header.slice(7)).digest();
  const expected = Buffer.from(TOKEN_SHA256, "hex");
  return digest.length === expected.length && timingSafeEqual(digest, expected);
}

// Sun-Thu 11:00-02:00, Friday 11:00-16:00 (before Shabbat),
// Saturday 19:00-02:00 (Motzei Shabbat). Shabbat daytime is closed.
const HOURS = [
  { day: 0, opens: "11:00", closes: "02:00" },
  { day: 1, opens: "11:00", closes: "02:00" },
  { day: 2, opens: "11:00", closes: "02:00" },
  { day: 3, opens: "11:00", closes: "02:00" },
  { day: 4, opens: "11:00", closes: "02:00" },
  { day: 5, opens: "11:00", closes: "16:00" },
  { day: 6, opens: "19:00", closes: "02:00" },
];

export async function POST(request: NextRequest) {
  if (!authorized(request)) return new Response("unauthorized", { status: 401 });
  if (!isDatabaseConfigured()) {
    return new Response("database not configured", { status: 503 });
  }
  try {
    const db = getPrisma();
    const before = await db.businessSettings.findUnique({ where: { id: 1 } });
    const zoneBefore = await db.deliveryZone.findFirst({
      where: { city: "דימונה" },
    });

    await db.$transaction(async (tx) => {
      await tx.businessSettings.upsert({
        where: { id: 1 },
        create: {
          id: 1,
          deliveryEnabled: true,
          street: "המרכז המסחרי, מול בנק הפועלים",
          city: "דימונה",
        },
        update: {
          deliveryEnabled: true,
          street: "המרכז המסחרי, מול בנק הפועלים",
          city: "דימונה",
        },
      });
      for (const hour of HOURS) {
        await tx.openingHour.upsert({
          where: { day: hour.day },
          create: hour,
          update: { opens: hour.opens, closes: hour.closes },
        });
      }
      // Preserve any fee/minimum the owner already set; only ensure the
      // Dimona zone exists and is active.
      if (zoneBefore) {
        await tx.deliveryZone.update({
          where: { id: zoneBefore.id },
          data: { isActive: true },
        });
      } else {
        await tx.deliveryZone.create({
          data: { id: "dimona", city: "דימונה", feeAgorot: 0, minOrderAgorot: 0, isActive: true },
        });
      }
    });

    const [settings, hours, zones] = await Promise.all([
      db.businessSettings.findUnique({ where: { id: 1 } }),
      db.openingHour.findMany({ orderBy: { day: "asc" } }),
      db.deliveryZone.findMany({ orderBy: { city: "asc" } }),
    ]);
    revalidatePath("/", "layout");
    const result = {
      ok: true,
      deliveryEnabled: settings?.deliveryEnabled ?? false,
      street: settings?.street ?? null,
      city: settings?.city ?? null,
      minOrderAgorot: settings?.minOrderAgorot ?? null,
      hours,
      zones: zones.map((z) => ({
        id: z.id,
        city: z.city,
        feeAgorot: z.feeAgorot,
        minOrderAgorot: z.minOrderAgorot,
        isActive: z.isActive,
      })),
      hadSettingsRow: Boolean(before),
    };
    log.info("settings.once_applied", result);
    return Response.json(result);
  } catch (error) {
    log.error("settings.once_failed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response("error", { status: 500 });
  }
}
