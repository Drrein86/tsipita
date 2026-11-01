/**
 * Seeds an empty database with the menu the owner supplied (src/lib/seed.ts).
 *
 *   npm run db:seed            # only fills empty tables — safe to re-run
 *
 * It never overwrites data that already exists, so running it against
 * production after the owner edited the menu changes nothing.
 */
import { PrismaClient } from "@prisma/client";

import {
  writeCategory,
  writeDish,
  writeMeal,
  writeOptionGroup,
  writeSettings,
} from "../src/lib/db/menu-repo";
import { seedData } from "../src/lib/seed";

const prisma = new PrismaClient();

async function main() {
  const [dishCount, settingsRow] = await Promise.all([
    prisma.dish.count(),
    prisma.businessSettings.findUnique({ where: { id: 1 } }),
  ]);

  if (dishCount === 0) {
    await prisma.$transaction(
      async (tx) => {
        for (const category of seedData.categories) await writeCategory(tx, category);
        for (const group of seedData.optionGroups) await writeOptionGroup(tx, group);
        for (const dish of seedData.dishes) await writeDish(tx, dish);
        for (const meal of seedData.meals) await writeMeal(tx, meal);
      },
      { timeout: 60_000 },
    );
    console.log(`[seed] menu: ${seedData.dishes.length} dishes, ${seedData.optionGroups.length} option groups`);
  } else {
    console.log(`[seed] menu already has ${dishCount} dishes — left untouched`);
  }

  if (!settingsRow) {
    const { specialHours: _special, ...settings } = seedData.settings;
    await writeSettings(prisma, settings);
    console.log("[seed] business settings created");
  } else {
    console.log("[seed] business settings already exist — left untouched");
  }

  const current = await prisma.businessSettings.findUnique({
    where: { id: 1 },
    select: { notificationWhatsapp: true },
  });
  if (current && !current.notificationWhatsapp) {
    await prisma.businessSettings.update({
      where: { id: 1 },
      data: { notificationWhatsapp: "0508882403" },
    });
    console.log("[seed] filled empty WhatsApp destination");
  }
}

main()
  .catch((error) => {
    console.error("[seed] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
