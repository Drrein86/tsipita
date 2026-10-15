/**
 * Logic checks for pricing, server-side re-pricing and the order store.
 *
 *   npm run verify:logic
 */

import {
  activePromotion,
  computeTotals,
  defaultSelections,
  dishFromPrice,
  findZone,
  formatPrice,
  groupsFor,
  mealSavings,
  repriceCart,
  resolveLine,
} from "../src/lib/pricing";
import { seedDatabase } from "../src/lib/seed";
import { createOrder, getPublicMenu, listOrders } from "../src/lib/store";
import { checkoutSchema } from "../src/lib/validation";
import { isValidIsraeliPhone } from "../src/lib/utils";
import type { LineChoice, MenuData, Selection } from "../src/lib/types";

let failures = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    console.log(`ok    ${name}`);
  } else {
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
    failures += 1;
  }
}

const menu: MenuData = {
  categories: seedDatabase.categories,
  dishes: seedDatabase.dishes,
  optionGroups: seedDatabase.optionGroups,
  meals: seedDatabase.meals,
  promotions: seedDatabase.promotions,
};

function choice(
  dishId: string,
  variantId: string,
  extra: Selection[] = [],
  quantity = 1,
  rest: Partial<LineChoice> = {},
): LineChoice {
  const dish = menu.dishes.find((item) => item.id === dishId);
  const groups = groupsFor(menu, dish?.optionGroupIds ?? []);
  return {
    dishId,
    variantId,
    selections: [...defaultSelections(groups), ...extra],
    mealId: null,
    mealSelections: [],
    note: null,
    quantity,
    ...rest,
  };
}

/* ---------- Formatting ---------- */

check("formatPrice renders whole shekels", formatPrice(27) === "27 ₪", formatPrice(27));
check("formatPrice keeps agorot", formatPrice(18.5) === "18.50 ₪", formatPrice(18.5));

/* ---------- Seed matches the supplied menu ---------- */

const expectedPrices: Record<string, Record<string, number>> = {
  sabich: { pita: 27 },
  schnitzel: { challah: 46, pita: 42, baguette: 50 },
  pargiyot: { pita: 46, "baguette-frena-jabata": 54 },
  kebab: { pita: 44, "baguette-frena-jabata": 52 },
  merguez: { pita: 46, baguette: 54 },
  asado: { pita: 52, "frena-jabata": 58 },
  entrecote: { pita: 52, "frena-jabata": 60 },
  "crispy-chicken": { plate: 52 },
  hamburger: { plate: 54 },
  arayes: { plate: 44 },
  "crispy-fries": { portion: 16 },
  "crispy-wings": { portion: 36 },
  "fried-cauliflower": { portion: 18 },
  "mashed-balls": { portion: 18 },
  "onion-rings": { portion: 18 },
  water: { unit: 8 },
  soda: { unit: 8 },
  can: { unit: 10 },
  bottle: { unit: 12 },
  "large-bottle": { unit: 15 },
};

for (const [dishId, variants] of Object.entries(expectedPrices)) {
  const dish = menu.dishes.find((candidate) => candidate.id === dishId);
  if (!dish) {
    check(`seed has ${dishId}`, false);
    continue;
  }
  const mismatches = Object.entries(variants).filter(([variantId, price]) => {
    const variant = dish.variants.find((item) => item.id === variantId);
    return !variant || variant.price !== price;
  });
  check(
    `prices for ${dish.name}`,
    mismatches.length === 0 && dish.variants.length === Object.keys(variants).length,
    mismatches.map(([id]) => id).join(", "),
  );
}

const burgerExtras = menu.optionGroups.find((group) => group.id === "burger-extras");
check(
  "burger extras priced as supplied",
  burgerExtras?.options.map((option) => option.price).join(",") === "20,14,8,6",
);

check("from-price picks the cheapest bread", dishFromPrice([{ price: 50 }, { price: 42 }, { price: 46 }]) === 42);

/* ---------- Server-side re-pricing ---------- */

const extras: Selection[] = [
  { groupId: "burger-extras", optionId: "extra-patty", quantity: 1 },
  { groupId: "burger-extras", optionId: "fried-egg", quantity: 1 },
];

const validCart: LineChoice[] = [
  choice("schnitzel", "baguette", [], 2),
  choice("hamburger", "plate", extras),
  choice("crispy-fries", "portion"),
];

const repriced = repriceCart(menu, validCart);
check("valid cart reprices", repriced.ok === true);

if (repriced.ok) {
  const totals = computeTotals(repriced.lines);
  // 2×50 + (54+20+8) + 16 = 198
  check("cart total is correct", totals.total === 198, String(totals.total));
  check("item count is correct", totals.itemCount === 4, String(totals.itemCount));
}

check(
  "unknown variant is rejected",
  repriceCart(menu, [choice("sabich", "baguette")]).ok === false,
);

check(
  "addon from an unlinked group is rejected",
  repriceCart(menu, [
    choice("schnitzel", "pita", [
      { groupId: "burger-extras", optionId: "extra-patty", quantity: 1 },
    ]),
  ]).ok === false,
);

check(
  "disabled dish is rejected",
  repriceCart(
    {
      ...menu,
      dishes: menu.dishes.map((dish) =>
        dish.id === "kebab" ? { ...dish, isAvailable: false } : dish,
      ),
    },
    [choice("kebab", "pita")],
  ).ok === false,
);

check(
  "zero quantity is rejected",
  repriceCart(menu, [choice("kebab", "pita", [], 0)]).ok === false,
);

const duplicateAddons = repriceCart(menu, [
  choice("hamburger", "plate", [
    { groupId: "burger-extras", optionId: "fried-egg", quantity: 1 },
    { groupId: "burger-extras", optionId: "fried-egg", quantity: 1 },
  ]),
]);
check(
  "a repeated addon is charged once",
  duplicateAddons.ok && computeTotals(duplicateAddons.lines).total === 62,
  duplicateAddons.ok
    ? String(computeTotals(duplicateAddons.lines).total)
    : "reprice failed",
);

const mergeable = repriceCart(menu, [
  choice("kebab", "pita"),
  choice("kebab", "pita", [], 2),
]);
check(
  "identical lines merge",
  mergeable.ok === true && mergeable.ok && mergeable.lines.length === 1 && mergeable.lines[0].quantity === 3,
);

const pita = resolveLine(menu, choice("schnitzel", "pita"));
const challah = resolveLine(menu, choice("schnitzel", "challah"));
check(
  "line keys separate different breads",
  pita.ok && challah.ok && pita.line.key !== challah.line.key,
);

/* ---------- Meals ---------- */

const mealGroups = groupsFor(menu, ["meal-fries", "meal-drink"]);
const mealChoice = choice("schnitzel", "pita", [], 1, {
  mealId: "classic-meal",
  mealSelections: defaultSelections(mealGroups),
});
const mealLine = resolveLine(menu, mealChoice);
check("a meal attaches to a main", mealLine.ok === true);
if (mealLine.ok && mealLine.line.meal) {
  // pita 42 + meal 26 + default sides 0 = 68. Fries 16 + can 10 = 26, so no saving.
  check("meal price is dish plus meal, not the sides again", mealLine.line.unitPrice === 68, String(mealLine.line.unitPrice));
  check(
    "saving is shown only against real menu prices",
    mealLine.line.meal.savings === 0,
    String(mealLine.line.meal.savings),
  );
}

const upgradedDrink = choice("schnitzel", "pita", [], 1, {
  mealId: "classic-meal",
  mealSelections: [
    { groupId: "meal-fries", optionId: "meal-fries", quantity: 1 },
    { groupId: "meal-drink", optionId: "meal-bottle", quantity: 1 },
  ],
});
const upgraded = resolveLine(menu, upgradedDrink);
check(
  "a drink upgrade is charged once",
  upgraded.ok && upgraded.line.unitPrice === 70,
  upgraded.ok ? String(upgraded.line.unitPrice) : "failed",
);

const cheaperMeal = {
  ...menu.meals[0],
  price: 20,
};
check(
  "saving appears when the meal is cheaper than the parts",
  mealSavings(menu, cheaperMeal, [
    {
      groupId: "meal-fries",
      groupName: "צ'יפס",
      optionId: "meal-fries",
      label: "צ'יפס קריספי",
      quantity: 1,
      included: true,
      single: true,
      charge: 0,
    },
    {
      groupId: "meal-drink",
      groupName: "שתייה",
      optionId: "meal-can",
      label: "פחית",
      quantity: 1,
      included: true,
      single: true,
      charge: 0,
    },
  ]) === 6,
);

/* ---------- Discounts and delivery ---------- */

if (repriced.ok) {
  const withDiscount = computeTotals(repriced.lines, {
    promotion: {
      id: "p",
      title: "10%",
      description: "",
      percentOff: 10,
      isActive: true,
    },
  });
  check(
    "percentage discount applies",
    withDiscount.discount === 19.8 && withDiscount.total === 178.2,
    `${withDiscount.discount} / ${withDiscount.total}`,
  );

  check(
    "delivery fee is ignored while delivery is disabled",
    findZone({ deliveryEnabled: false, deliveryZones: [{ id: "z", city: "דימונה", fee: 15, minOrder: 0, isActive: true }] }, "דימונה") === null,
  );

  const zone = findZone(
    {
      deliveryEnabled: true,
      deliveryZones: [{ id: "z", city: "דימונה", fee: 15, minOrder: 0, isActive: true }],
    },
    "דימונה",
  );
  check("an active zone is found by city", zone?.fee === 15);
  check(
    "delivery fee applies when a zone matches",
    computeTotals(repriced.lines, { deliveryFee: zone?.fee }).total === 213,
  );
  check(
    "pickup is never charged delivery",
    computeTotals(repriced.lines, { deliveryFee: 0 }).total === 198,
  );
}

check(
  "inactive promotions are ignored",
  activePromotion([
    { id: "x", title: "", description: "", percentOff: 20, isActive: false },
  ]) === null,
);

/* ---------- Validation ---------- */

check("israeli mobile accepted", isValidIsraeliPhone("050-1234567"));
check("israeli landline accepted", isValidIsraeliPhone("08-6543210"));
check("short number rejected", !isValidIsraeliPhone("12345"));
check("foreign number rejected", !isValidIsraeliPhone("+1 555 0100"));

check(
  "checkout rejects an empty cart",
  !checkoutSchema.safeParse({
    customerName: "דני",
    phone: "0501234567",
    orderType: "pickup",
    lines: [],
    expectedTotal: 0,
  }).success,
);

check(
  "checkout rejects a bad phone",
  !checkoutSchema.safeParse({
    customerName: "דני",
    phone: "123",
    orderType: "pickup",
    lines: validCart,
    expectedTotal: 198,
  }).success,
);

check(
  "checkout accepts a valid pickup payload",
  checkoutSchema.safeParse({
    customerName: "דני כהן",
    phone: "050-1234567",
    orderType: "pickup",
    lines: validCart,
    expectedTotal: 198,
  }).success,
);

check(
  "checkout rejects delivery without an address",
  !checkoutSchema.safeParse({
    customerName: "דני כהן",
    phone: "050-1234567",
    orderType: "delivery",
    lines: validCart,
    expectedTotal: 198,
  }).success,
);

check(
  "checkout accepts a delivery address",
  checkoutSchema.safeParse({
    customerName: "דני כהן",
    phone: "050-1234567",
    orderType: "delivery",
    address: {
      city: "דימונה",
      street: "הרצל",
      houseNumber: "12",
      apartment: "3",
      courierNote: null,
    },
    lines: validCart,
    expectedTotal: 213,
  }).success,
);

/* ---------- Store round-trip ---------- */

const publicMenu = await getPublicMenu();
check(
  "public menu hides nothing unexpected",
  publicMenu.dishes.length === menu.dishes.filter((dish) => dish.isAvailable).length,
);

if (repriced.ok) {
  const before = (await listOrders()).length;
  const order = await createOrder({
    customerName: "בדיקה אוטומטית",
    phone: "0500000000",
    orderType: "pickup",
    address: null,
    note: "נוצר על ידי scripts/verify-logic.ts",
    lines: repriced.lines,
    totals: computeTotals(repriced.lines),
    paymentMethod: "cash_on_site",
  });

  const after = await listOrders();
  check("order is persisted", after.length === before + 1);
  check("order gets a reference", /^TS-\d+$/.test(order.reference), order.reference);
  check("new order starts as new", order.status === "new");
  check(
    "persisted order keeps its total",
    after.find((item) => item.id === order.id)?.totals.total === 198,
  );
}

console.log(
  failures === 0
    ? "\nAll logic checks passed."
    : `\n${failures} logic checks failed.`,
);
process.exit(failures === 0 ? 0 : 1);
