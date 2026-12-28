import type {
  CartLine,
  CartTotals,
  DeliveryZone,
  Dish,
  LineChoice,
  Meal,
  MenuData,
  OptionGroup,
  Promotion,
  ResolvedMeal,
  ResolvedOption,
  ResolvedRemoval,
  Selection,
  SiteSettings,
} from "./types";
import { fromAgorot, sumShekels, toAgorot } from "./money";

/**
 * One pricing engine for the whole app. The dish dialog uses it for the live
 * price, the cart uses it to re-price stored lines against the current menu,
 * and the server uses it to decide what an order actually costs.
 */

export const CURRENCY = "₪";
export const MAX_LINE_QTY = 50;
export const NOTE_MAX = 140;

/** `27 ₪` — digits stay LTR, the sign sits where a Hebrew reader expects it. */
export function formatPrice(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(2);
  return `${text} ${CURRENCY}`;
}

/** Cheapest way to order a dish — what the menu card shows. */
export function dishFromPrice(variants: { price: number }[]): number {
  return variants.reduce(
    (min, variant) => (variant.price < min ? variant.price : min),
    variants[0]?.price ?? 0,
  );
}

/** `true` when the bread choice changes the price, so the card says "החל מ-". */
export function hasPriceRange(variants: { price: number }[]): boolean {
  return new Set(variants.map((variant) => variant.price)).size > 1;
}

export function isSingleChoice(group: OptionGroup): boolean {
  return group.maxSelect === 1;
}

/** Groups in the order the dish (or meal) lists them; unknown ids are skipped. */
export function groupsFor(menu: Pick<MenuData, "optionGroups">, ids: string[]) {
  return ids
    .map((id) => menu.optionGroups.find((group) => group.id === id))
    .filter((group): group is OptionGroup => Boolean(group));
}

export function mealsForDish(
  menu: Pick<MenuData, "meals">,
  dishId: string,
): Meal[] {
  return menu.meals.filter(
    (meal) => meal.isActive && meal.dishIds.includes(dishId),
  );
}

/** What a group starts with: every available included option, once. */
export function defaultSelections(groups: OptionGroup[]): Selection[] {
  return groups.flatMap((group) =>
    group.options
      .filter((option) => option.included && option.isAvailable)
      .slice(0, group.maxSelect ?? undefined)
      .map((option) => ({
        groupId: group.id,
        optionId: option.id,
        quantity: 1,
      })),
  );
}

function optionCharge(
  option: { price: number; included: boolean },
  quantity: number,
): number {
  const chargedUnits = Math.max(0, quantity - (option.included ? 1 : 0));
  return fromAgorot(toAgorot(option.price) * chargedUnits);
}

type GroupResolution =
  | { ok: true; options: ResolvedOption[]; removals: ResolvedRemoval[] }
  | { ok: false; error: string; groupId?: string };

/**
 * Checks a set of selections against the groups that are allowed for this
 * dish or meal and prices them. Repeated entries for the same option count
 * once, so a doubled payload can never double a charge.
 */
export function resolveSelections(
  groups: OptionGroup[],
  selections: Selection[],
  context: string,
): GroupResolution {
  const seen = new Set<string>();
  const picked: Selection[] = [];

  for (const selection of selections) {
    const id = `${selection.groupId}:${selection.optionId}`;
    if (seen.has(id)) continue;
    seen.add(id);
    picked.push(selection);
  }

  const options: ResolvedOption[] = [];
  const removals: ResolvedRemoval[] = [];

  for (const selection of picked) {
    const group = groups.find((item) => item.id === selection.groupId);
    const option = group?.options.find((item) => item.id === selection.optionId);
    if (!group || !option || !option.isAvailable) {
      return {
        ok: false,
        error: `אחת האפשרויות שנבחרו עבור ${context} אינה זמינה`,
        groupId: selection.groupId,
      };
    }

    const quantity = Math.floor(selection.quantity);
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > option.maxQuantity) {
      return {
        ok: false,
        error: `כמות לא תקינה עבור ${option.label}`,
        groupId: group.id,
      };
    }
  }

  for (const group of groups) {
    const chosen = picked.filter((selection) => selection.groupId === group.id);

    if (chosen.length < group.minSelect) {
      return {
        ok: false,
        error:
          group.minSelect === 1
            ? `נא לבחור ${group.name}`
            : `נא לבחור לפחות ${group.minSelect} ב${group.name}`,
        groupId: group.id,
      };
    }
    if (group.maxSelect !== null && chosen.length > group.maxSelect) {
      return {
        ok: false,
        error:
          group.maxSelect === 1
            ? `ניתן לבחור אפשרות אחת ב${group.name}`
            : `ניתן לבחור עד ${group.maxSelect} ב${group.name}`,
        groupId: group.id,
      };
    }

    // Keep the order the owner set in the admin, not the order of clicks.
    for (const option of group.options) {
      const selection = chosen.find((item) => item.optionId === option.id);
      if (selection) {
        const quantity = Math.floor(selection.quantity);
        options.push({
          groupId: group.id,
          groupName: group.name,
          optionId: option.id,
          label: option.label,
          quantity,
          included: option.included,
          single: isSingleChoice(group),
          charge: optionCharge(option, quantity),
        });
      } else if (
        option.included &&
        option.isAvailable &&
        !isSingleChoice(group)
      ) {
        removals.push({ groupId: group.id, optionId: option.id, label: option.label });
      }
    }
  }

  return { ok: true, options, removals };
}

/**
 * Saving against buying the meal's parts on their own — only when every part
 * maps to a real dish on the menu. Anything else reports no saving at all.
 */
export function mealSavings(
  menu: Pick<MenuData, "dishes" | "optionGroups">,
  meal: Meal,
  options: ResolvedOption[],
): number {
  if (options.length === 0) return 0;
  const groups = groupsFor(menu, meal.optionGroupIds);

  let separately = 0;
  for (const resolved of options) {
    const option = groups
      .find((group) => group.id === resolved.groupId)
      ?.options.find((item) => item.id === resolved.optionId);
    const reference = option?.referenceDishId
      ? menu.dishes.find(
          (dish) => dish.id === option.referenceDishId && dish.isAvailable,
        )
      : undefined;
    if (!reference) return 0;
    separately += dishFromPrice(reference.variants) * resolved.quantity;
  }

  const mealCost =
    meal.price + options.reduce((sum, option) => sum + option.charge, 0);
  return Math.max(0, Math.round((separately - mealCost) * 100) / 100);
}

function selectionKey(selections: { groupId: string; optionId: string; quantity: number }[]) {
  return selections
    .map((item) => `${item.groupId}:${item.optionId}:${item.quantity}`)
    .sort()
    .join(",");
}

/** Identity of a cart line. Two additions with the same key are the same product. */
export function lineKey(
  line: Pick<CartLine, "dishId" | "variantId" | "options" | "meal" | "note">,
): string {
  return [
    line.dishId,
    line.variantId,
    selectionKey(line.options),
    line.meal ? `${line.meal.id}[${selectionKey(line.meal.options)}]` : "-",
    line.note?.trim() ?? "",
  ].join("|");
}

export function cleanNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim().replace(/\s+/g, " ") ?? "";
  return trimmed ? trimmed.slice(0, NOTE_MAX) : null;
}

export type ResolveResult =
  | { ok: true; line: CartLine }
  | { ok: false; error: string; groupId?: string };

/** Turns what the guest chose into a priced line, using only the menu given. */
export function resolveLine(menu: MenuData, choice: LineChoice): ResolveResult {
  const dish: Dish | undefined = menu.dishes.find(
    (candidate) => candidate.id === choice.dishId,
  );
  if (!dish || !dish.isAvailable) {
    return { ok: false, error: "אחת המנות בסל אינה זמינה יותר" };
  }

  const variant = dish.variants.find((item) => item.id === choice.variantId);
  if (!variant) {
    return {
      ok: false,
      error:
        dish.variants.length > 1
          ? `נא לבחור סוג לחם עבור ${dish.name}`
          : `האפשרות שנבחרה עבור ${dish.name} אינה זמינה`,
      groupId: "variant",
    };
  }

  const dishGroups = groupsFor(menu, dish.optionGroupIds);
  const resolved = resolveSelections(dishGroups, choice.selections, dish.name);
  if (!resolved.ok) return resolved;

  let meal: ResolvedMeal | null = null;
  if (choice.mealId) {
    const definition = mealsForDish(menu, dish.id).find(
      (item) => item.id === choice.mealId,
    );
    if (!definition) {
      return { ok: false, error: `הארוחה שנבחרה עבור ${dish.name} אינה זמינה` };
    }
    const mealGroups = groupsFor(menu, definition.optionGroupIds);
    const mealResolved = resolveSelections(
      mealGroups,
      choice.mealSelections,
      definition.name,
    );
    if (!mealResolved.ok) return mealResolved;

    meal = {
      id: definition.id,
      name: definition.name,
      price: definition.price,
      options: mealResolved.options,
      savings: mealSavings(menu, definition, mealResolved.options),
    };
  } else if (choice.mealSelections.length > 0) {
    return { ok: false, error: "בחירות ארוחה נשלחו ללא ארוחה" };
  }

  const quantity = Math.floor(choice.quantity);
  if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_LINE_QTY) {
    return { ok: false, error: "כמות לא תקינה בסל" };
  }

  const note = cleanNote(choice.note);

  const unitPrice = sumShekels([
    variant.price,
    ...resolved.options.map((option) => option.charge),
    ...(meal ? [meal.price, ...meal.options.map((option) => option.charge)] : []),
  ]);

  const line: CartLine = {
    key: "",
    dishId: dish.id,
    dishName: dish.name,
    imageUrl: dish.imageUrl,
    variantId: variant.id,
    variantLabel: variant.label,
    variantPrice: variant.price,
    options: resolved.options,
    removals: resolved.removals,
    meal,
    note,
    quantity,
    unitPrice,
  };
  line.key = lineKey(line);

  return { ok: true, line };
}

/** The choices behind a line — what goes back to the server, or into the editor. */
export function lineChoiceOf(line: CartLine): LineChoice {
  return {
    dishId: line.dishId,
    variantId: line.variantId,
    selections: line.options.map(({ groupId, optionId, quantity }) => ({
      groupId,
      optionId,
      quantity,
    })),
    mealId: line.meal?.id ?? null,
    mealSelections:
      line.meal?.options.map(({ groupId, optionId, quantity }) => ({
        groupId,
        optionId,
        quantity,
      })) ?? [],
    note: line.note,
    quantity: line.quantity,
  };
}

export function lineTotal(line: Pick<CartLine, "unitPrice" | "quantity">): number {
  return fromAgorot(toAgorot(line.unitPrice) * line.quantity);
}

export type RepriceResult =
  | { ok: true; lines: CartLine[] }
  | { ok: false; error: string; index: number };

/**
 * Rebuilds every line from the live menu. The client's prices are ignored
 * entirely, so a tampered payload can't change what an order costs.
 */
export function repriceCart(menu: MenuData, choices: LineChoice[]): RepriceResult {
  if (choices.length === 0) {
    return { ok: false, error: "הסל ריק", index: -1 };
  }

  const lines: CartLine[] = [];
  for (const [index, choice] of choices.entries()) {
    const result = resolveLine(menu, choice);
    if (!result.ok) return { ok: false, error: result.error, index };

    const existing = lines.find((line) => line.key === result.line.key);
    if (existing) {
      existing.quantity = Math.min(
        MAX_LINE_QTY,
        existing.quantity + result.line.quantity,
      );
    } else {
      lines.push(result.line);
    }
  }
  return { ok: true, lines };
}

/* ---------- Totals & delivery ---------- */

export function activePromotion(promotions: Promotion[]): Promotion | null {
  return (
    promotions.find(
      (promotion) =>
        promotion.isActive &&
        promotion.percentOff > 0 &&
        promotion.percentOff <= 100,
    ) ?? null
  );
}

export function computeTotals(
  lines: Pick<CartLine, "unitPrice" | "quantity">[],
  options: { promotion?: Promotion | null; deliveryFee?: number } = {},
): CartTotals {
  const subtotal = lines.reduce(
    (sum, line) => sum + toAgorot(line.unitPrice) * line.quantity,
    0,
  );

  const promotion = options.promotion ?? null;
  const discount = promotion
    ? Math.round((subtotal * promotion.percentOff) / 100)
    : 0;
  const deliveryFee = Math.max(0, toAgorot(options.deliveryFee ?? 0));

  return {
    subtotal: fromAgorot(subtotal),
    discount: fromAgorot(discount),
    deliveryFee: fromAgorot(deliveryFee),
    total: fromAgorot(Math.max(0, subtotal - discount) + deliveryFee),
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
  };
}

export function normaliseCity(city: string): string {
  return city.trim().replace(/\s+/g, " ").replace(/[״"']/g, "");
}

export function activeZones(
  settings: Pick<SiteSettings, "deliveryEnabled" | "deliveryZones">,
): DeliveryZone[] {
  if (!settings.deliveryEnabled) return [];
  return settings.deliveryZones.filter((zone) => zone.isActive);
}

export function isDeliveryAvailable(
  settings: Pick<SiteSettings, "deliveryEnabled" | "deliveryZones">,
): boolean {
  return activeZones(settings).length > 0;
}

export function findZone(
  settings: Pick<SiteSettings, "deliveryEnabled" | "deliveryZones">,
  city: string,
): DeliveryZone | null {
  const wanted = normaliseCity(city);
  return (
    activeZones(settings).find((zone) => normaliseCity(zone.city) === wanted) ??
    null
  );
}

/** The minimum that applies: the general one, or the zone's if it is higher. */
export function effectiveMinimum(
  settings: Pick<SiteSettings, "minOrder">,
  zone: DeliveryZone | null,
): number {
  return Math.max(settings.minOrder, zone?.minOrder ?? 0);
}

/* ---------- Presentation ---------- */

function describeOption(option: ResolvedOption): string {
  return option.quantity > 1 ? `${option.label} ×${option.quantity}` : option.label;
}

export type LineDescription = {
  /**
   * What IS in the dish: bread is separate, this is veggies/sauces/extras/spice.
   * The owner asked for positive-only summaries ("רק מה עם"): anything the
   * guest removed simply does not appear here, and there is no "בלי:" line.
   */
  with: string[];
  meal: string | null;
};

/** Variant labels that are not a real choice and must never reach the kitchen. */
const GENERIC_VARIANTS = new Set(["מנה", "יחידה", "plate", "portion", "unit"]);

/** Bread label to show, or null for a plain portion ("לחם: מנה" bug). */
export function variantDisplayLabel(label: string | null | undefined): string | null {
  const trimmed = label?.trim();
  if (!trimmed || GENERIC_VARIANTS.has(trimmed)) return null;
  return trimmed;
}

const NEGATIVE_SPICE = new Set(["ללא חריף", "בלי חריף", "לא חריף"]);

/**
 * Human-readable summary of a line for the cart, checkout, receipt, admin,
 * email and WhatsApp. Positive only, per the owner: list what is in the dish
 * and nothing else. Removed ingredients are absent from `with` because they
 * were never resolved as options, and "ללא חריף" adds no line at all — spice
 * appears only when the guest actually chose it ("חריף בצד", "חריף בינוני"…).
 */
export function describeLine(
  line: Pick<CartLine, "options" | "meal">,
): LineDescription {
  const withItems: string[] = [];
  for (const option of line.options) {
    if (NEGATIVE_SPICE.has(option.label.trim())) continue;
    const label = describeOption(option);
    if (!withItems.includes(label)) withItems.push(label);
  }
  return {
    with: withItems,
    meal: line.meal
      ? [
          ...(line.meal.name.trim() === "ארוחה" ? [] : [line.meal.name]),
          ...line.meal.options.map(describeOption),
        ].join(" · ") || line.meal.name
      : null,
  };
}

/**
 * One order line as clear kitchen text, shared by WhatsApp, email and admin:
 *   1 × המבורגר — 60 ₪
 *      לחם: בגט
 *      עם: חסה, עגבנייה, שום קונפי
 *      הערה: ...
 */
export function formatOrderLine(
  line: CartLine,
  options: { bullet?: string; indent?: string } = {},
): string {
  const bullet = options.bullet ?? "• ";
  const indent = options.indent ?? "   ";
  const details = describeLine(line);
  const title = line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName;
  const rows = [`${bullet}${line.quantity} × ${title} — ${formatPrice(lineTotal(line))}`];
  const bread = variantDisplayLabel(line.variantLabel);
  if (bread) rows.push(`${indent}לחם: ${bread}`);
  if (details.with.length) rows.push(`${indent}עם: ${details.with.join(", ")}`);
  if (details.meal) rows.push(`${indent}ארוחה: ${details.meal}`);
  if (line.note) rows.push(`${indent}הערה: ${line.note}`);
  return rows.join("\n");
}
