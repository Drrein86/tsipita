import { createHash, timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

import { writeMeal } from "@/lib/db/menu-repo";
import { log } from "@/lib/log";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";
import { seedData } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// One-time endpoint for owner-approved prices (2026-12-28): delivery fee 20,
// minimum order 50, Nestea 12 available, hamburger meal promo 72 total,
// other meals regular +26. Only the SHA-256 of the bearer token lives in
// code; the route is removed immediately after it runs.
const TOKEN_SHA256 =
  "2da60e710b85e74fa6f18e1cd76aaf7bc5ee3cfd91899e6d7ef04836abc50c26";

function authorized(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const digest = createHash("sha256").update(header.slice(7)).digest();
  const expected = Buffer.from(TOKEN_SHA256, "hex");
  return digest.length === expected.length && timingSafeEqual(digest, expected);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return new Response("unauthorized", { status: 401 });
  if (!isDatabaseConfigured()) {
    return new Response("database not configured", { status: 503 });
  }
  try {
    const db = getPrisma();
    await db.$transaction(
      async (tx) => {
        await tx.businessSettings.upsert({
          where: { id: 1 },
          create: { id: 1, deliveryEnabled: true, minOrderAgorot: 5000 },
          update: { deliveryEnabled: true, minOrderAgorot: 5000 },
        });
        await tx.deliveryZone.upsert({
          where: { city: "דימונה" },
          create: {
            id: "dimona",
            city: "דימונה",
            feeAgorot: 2000,
            minOrderAgorot: 5000,
            isActive: true,
          },
          update: { feeAgorot: 2000, minOrderAgorot: 5000, isActive: true },
        });
        await tx.dish.update({
          where: { id: "nestea" },
          data: { isAvailable: true, archivedAt: null },
        });
        await tx.dishVariant.updateMany({
          where: { dishId: "nestea" },
          data: { priceAgorot: 1200 },
        });
        for (const meal of seedData.meals) await writeMeal(tx, meal);
      },
      { timeout: 60_000 },
    );

    const [settings, zone, nestea, meals] = await Promise.all([
      db.businessSettings.findUnique({ where: { id: 1 } }),
      db.deliveryZone.findUnique({ where: { city: "דימונה" } }),
      db.dish.findUnique({
        where: { id: "nestea" },
        include: { variants: true },
      }),
      db.meal.findMany({
        include: { dishes: { select: { dishId: true } } },
        orderBy: { id: "asc" },
      }),
    ]);
    revalidatePath("/", "layout");
    return Response.json({
      ok: true,
      minOrderAgorot: settings?.minOrderAgorot ?? null,
      zone: zone
        ? {
            city: zone.city,
            feeAgorot: zone.feeAgorot,
            minOrderAgorot: zone.minOrderAgorot,
            isActive: zone.isActive,
          }
        : null,
      nestea: nestea
        ? {
            isAvailable: nestea.isAvailable,
            pricesAgorot: nestea.variants.map((v) => v.priceAgorot),
          }
        : null,
      meals: meals.map((meal) => ({
        id: meal.id,
        name: meal.name,
        priceAgorot: meal.priceAgorot,
        isActive: meal.isActive,
        dishIds: meal.dishes.map((d) => d.dishId),
      })),
    });
  } catch (error) {
    log.error("prices_once.failed", {
      error: error instanceof Error ? error : String(error),
    });
    return new Response("failed", { status: 500 });
  }
}
