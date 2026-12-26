/**
 * Splits combined bread variants ("באגט, פרנה או ג'בטה") in an existing
 * database into one variant per bread, at the same price, so the customer
 * actually chooses a bread. Also normalises spelling to בגט / גבטה.
 *
 *   node --import tsx scripts/fix-bread-variants.mts           # dry run
 *   node --import tsx scripts/fix-bread-variants.mts --apply   # write
 *
 * Run against production only after the owner approves; the dry run prints
 * exactly what would change and writes nothing.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

const BREADS: Record<string, { id: string; label: string }> = {
  "באגט": { id: "baguette", label: "בגט" },
  "בגט": { id: "baguette", label: "בגט" },
  "פרנה": { id: "frena", label: "פרנה" },
  "ג'בטה": { id: "gabata", label: "גבטה" },
  "גבטה": { id: "gabata", label: "גבטה" },
};

function splitLabel(label: string): { id: string; label: string }[] | null {
  const parts = label
    .split(/,|\s+או\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length < 2) return null;
  const breads = parts.map((part) => BREADS[part]);
  return breads.every(Boolean) ? (breads as { id: string; label: string }[]) : null;
}

async function main() {
  const variants = await prisma.dishVariant.findMany({
    orderBy: [{ dishId: "asc" }, { sortOrder: "asc" }],
  });
  let changes = 0;
  for (const variant of variants) {
    const breads = splitLabel(variant.label);
    const renamed = BREADS[variant.label.trim()];
    if (!breads && (!renamed || renamed.label === variant.label)) continue;
    changes += 1;
    if (breads) {
      console.log(
        `${variant.dishId}/${variant.id} "${variant.label}" -> ${breads.map((b) => b.label).join(" | ")} @ ${variant.priceAgorot / 100} ₪`,
      );
      if (apply) {
        await prisma.$transaction([
          prisma.dishVariant.delete({
            where: { dishId_id: { dishId: variant.dishId, id: variant.id } },
          }),
          ...breads.map((bread, index) =>
            prisma.dishVariant.upsert({
              where: { dishId_id: { dishId: variant.dishId, id: bread.id } },
              create: {
                dishId: variant.dishId,
                id: bread.id,
                label: bread.label,
                priceAgorot: variant.priceAgorot,
                sortOrder: variant.sortOrder + index,
              },
              update: { label: bread.label, priceAgorot: variant.priceAgorot },
            }),
          ),
        ]);
      }
    } else if (renamed) {
      console.log(`${variant.dishId}/${variant.id} "${variant.label}" -> "${renamed.label}"`);
      if (apply) {
        await prisma.dishVariant.update({
          where: { dishId_id: { dishId: variant.dishId, id: variant.id } },
          data: { label: renamed.label },
        });
      }
    }
  }
  console.log(
    changes === 0
      ? "[bread] nothing to change"
      : `[bread] ${changes} variant(s) ${apply ? "updated" : "would change (dry run, pass --apply to write)"}`,
  );
}

main()
  .catch((error) => {
    console.error("[bread] failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
