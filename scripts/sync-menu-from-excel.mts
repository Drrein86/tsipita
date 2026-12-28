/**
 * Syncs the live menu to the owner's Excel base menu (src/lib/seed.ts,
 * updated 2026-12-26): prices, drink flavours, salads, sauces.
 *
 *   node --import tsx scripts/sync-menu-from-excel.mts           # dry run
 *   node --import tsx scripts/sync-menu-from-excel.mts --apply   # write
 *
 * Safe for existing orders: nothing is deleted. Dishes/options that are no
 * longer on the menu (generic can/bottle/large-bottle, old veggies) are
 * archived (hidden), order history keeps its own snapshots. Settings,
 * hours and delivery config are untouched.
 */
import { PrismaClient } from "@prisma/client";

import {
  writeCategory,
  writeDish,
  writeMeal,
  writeOptionGroup,
} from "../src/lib/db/menu-repo";
import { seedData } from "../src/lib/seed";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

const OBSOLETE_DISHES = ["can", "bottle", "large-bottle"];

async function main() {
  const [dishes, groups] = await Promise.all([
    prisma.dish.findMany({ include: { variants: true } }),
    prisma.optionGroup.findMany({ include: { options: true } }),
  ]);
  const byId = new Map(dishes.map((d) => [d.id, d]));

  for (const dish of seedData.dishes) {
    const existing = byId.get(dish.id);
    const priceLine = dish.variants.map((v) => `${v.label} ${v.price}`).join(" · ");
    console.log(
      `${existing ? "update" : "create"} dish ${dish.id} (${dish.name}) [${dish.categoryId}] ${priceLine}${dish.isAvailable ? "" : " (unavailable)"}`,
    );
  }
  for (const group of seedData.optionGroups) {
    const existing = groups.find((g) => g.id === group.id);
    console.log(
      `${existing ? "update" : "create"} group ${group.id} (${group.name}): ${group.options.map((o) => o.label).join(", ")}`,
    );
  }
  for (const id of OBSOLETE_DISHES) {
    if (byId.has(id)) console.log(`retire dish ${id} (archive/hide, keep history)`);
  }

  if (!apply) {
    console.log("[menu-sync] dry run — pass --apply to write");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      for (const category of seedData.categories) await writeCategory(tx, category);
      for (const group of seedData.optionGroups) await writeOptionGroup(tx, group);
      for (const dish of seedData.dishes) await writeDish(tx, dish);
      for (const meal of seedData.meals) await writeMeal(tx, meal);
      await tx.dish.updateMany({
        where: { id: { in: OBSOLETE_DISHES } },
        data: { isAvailable: false, archivedAt: new Date() },
      });
    },
    { timeout: 60_000 },
  );
  console.log("[menu-sync] applied");
}

main()
  .catch((error) => {
    console.error("[menu-sync] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
