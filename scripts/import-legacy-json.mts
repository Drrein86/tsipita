/**
 * One-time import of the old `.data/db.json` store (menu, settings, reviews)
 * into PostgreSQL, for an environment that was edited before the move.
 *
 *   node --import tsx scripts/import-legacy-json.mts [path] [--apply]
 *
 * Without --apply it only prints what it would write. Orders are not imported:
 * the file store never ran in production, so it holds only local test orders.
 */
import { readFileSync } from "node:fs";

import { PrismaClient } from "@prisma/client";

import {
  writeCategory,
  writeDish,
  writeMeal,
  writeOptionGroup,
  writePromotion,
  writeSettings,
} from "../src/lib/db/menu-repo";
import type { SeedData } from "../src/lib/types";

const file = process.argv.find((arg, index) => index > 1 && !arg.startsWith("--")) ?? ".data/db.json";
const apply = process.argv.includes("--apply");

const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<SeedData>;
const summary = {
  categories: raw.categories?.length ?? 0,
  optionGroups: raw.optionGroups?.length ?? 0,
  dishes: raw.dishes?.length ?? 0,
  meals: raw.meals?.length ?? 0,
  promotions: raw.promotions?.length ?? 0,
  reviews: raw.reviews?.length ?? 0,
  settings: Boolean(raw.settings),
};
console.log(`[import] ${file}:`, summary);

if (!apply) {
  console.log("[import] dry run — pass --apply to write");
  process.exit(0);
}

const prisma = new PrismaClient();
try {
  await prisma.$transaction(
    async (tx) => {
      for (const category of raw.categories ?? []) await writeCategory(tx, category);
      for (const group of raw.optionGroups ?? []) await writeOptionGroup(tx, group);
      for (const dish of raw.dishes ?? []) {
        await writeDish(tx, { ...dish, slug: dish.slug || dish.id });
      }
      for (const meal of raw.meals ?? []) await writeMeal(tx, meal);
      for (const promotion of raw.promotions ?? []) await writePromotion(tx, promotion);
      for (const review of raw.reviews ?? []) {
        const { id, ...data } = review;
        await tx.review.upsert({ where: { id }, create: { id, ...data }, update: data });
      }
      if (raw.settings) {
        const { specialHours: _special, ...settings } = raw.settings;
        await writeSettings(tx, settings);
      }
    },
    { timeout: 60_000 },
  );
  console.log("[import] done");
} finally {
  await prisma.$disconnect();
}
