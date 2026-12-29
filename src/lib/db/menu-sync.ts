import type { PrismaClient } from "@prisma/client";

import { writeCategory, writeDish, writeMeal, writeOptionGroup } from "@/lib/db/menu-repo";
import { seedData } from "@/lib/seed";

/** Dishes replaced by flavoured drinks in the owner Excel menu. Retired, never deleted. */
const OBSOLETE_DISHES = ["can", "bottle", "large-bottle"];

/**
 * Syncs the live menu to the owner-approved base menu in src/lib/seed.ts
 * (Excel file, 2026-12-26). Nothing is deleted: obsolete dishes are archived
 * (hidden from the menu) and order history keeps its snapshots. Settings untouched.
 */
export async function syncMenuFromSeed(prisma: PrismaClient): Promise<{ dishes: number; groups: number }> {
  await prisma.$transaction(
    async (tx) => {
      // Fix the Excel misspelling in the DB itself, not just in display.
      await tx.optionItem.updateMany({
        where: { label: { in: ["צמצורי", "צימיצורי", "צ׳ימיצ׳ורי"] } },
        data: { label: "צ'ימיצ'ורי" },
      });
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
  return { dishes: seedData.dishes.length, groups: seedData.optionGroups.length };
}
