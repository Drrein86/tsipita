import type { Variant as DishVariant } from "@/lib/types";

/**
 * Splits combined bread variants ("באגט, פרנה או ג'בטה") stored in older
 * databases into one variant per bread at the same price, so the customer
 * actually chooses a bread. Normalises spelling to בגט / גבטה.
 * Mirrors scripts/fix-bread-variants.mts, which can later make the same
 * change permanent in the database itself.
 */
const BREADS: Record<string, { id: string; label: string }> = {
  "באגט": { id: "baguette", label: "בגט" },
  "בגט": { id: "baguette", label: "בגט" },
  "פרנה": { id: "frena", label: "פרנה" },
  "ג'בטה": { id: "gabata", label: "גבטה" },
  "גבטה": { id: "gabata", label: "גבטה" },
};

export function splitBreadVariants(variants: DishVariant[]): DishVariant[] {
  const out: DishVariant[] = [];
  for (const variant of variants) {
    const parts = variant.label
      .split(/,|\s+או\s+/)
      .map((part) => part.trim())
      .filter(Boolean);
    const breads = parts.map((part) => BREADS[part]);
    if (parts.length >= 2 && breads.every(Boolean)) {
      for (const bread of breads) {
        if (!out.some((item) => item.id === bread.id)) {
          out.push({ id: bread.id, label: bread.label, price: variant.price });
        }
      }
      continue;
    }
    const renamed = BREADS[variant.label.trim()];
    out.push(renamed ? { ...variant, label: renamed.label } : variant);
  }
  return out;
}
