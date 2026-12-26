import { describe, expect, it } from "vitest";

import { fromAgorot, sumShekels, toAgorot } from "@/lib/money";
import {
  activePromotion,
  computeTotals,
  defaultSelections,
  dishFromPrice,
  effectiveMinimum,
  findZone,
  formatPrice,
  groupsFor,
  mealSavings,
  repriceCart,
  resolveLine,
} from "@/lib/pricing";
import { seedData } from "@/lib/seed";
import type { LineChoice, MenuData, Selection } from "@/lib/types";

const menu: MenuData = {
  categories: seedData.categories,
  dishes: seedData.dishes,
  optionGroups: seedData.optionGroups,
  meals: seedData.meals,
  promotions: seedData.promotions,
};

function choice(dishId: string, variantId: string, extra: Selection[] = [], quantity = 1, rest: Partial<LineChoice> = {}): LineChoice {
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

const extras: Selection[] = [
  { groupId: "burger-extras", optionId: "extra-patty", quantity: 1 },
  { groupId: "burger-extras", optionId: "fried-egg", quantity: 1 },
];
const validCart = [choice("schnitzel", "baguette", [], 2), choice("hamburger", "plate", extras), choice("crispy-fries", "portion")];

describe("money", () => {
  it("converts shekels to agorot without float drift", () => {
    expect(toAgorot(18.5)).toBe(1850);
    expect(toAgorot(0.1 + 0.2)).toBe(30);
    expect(fromAgorot(1999)).toBe(19.99);
    expect(sumShekels([0.1, 0.2, 0.3])).toBe(0.6);
  });

  it("formats prices", () => {
    expect(formatPrice(27)).toBe("27 ₪");
    expect(formatPrice(18.5)).toBe("18.50 ₪");
  });
});

describe("seed matches the supplied menu", () => {
  const expected: Record<string, Record<string, number>> = {
    sabich: { pita: 27 },
    schnitzel: { challah: 42, pita: 46, baguette: 50, frena: 50, gabata: 50 },
    pargiyot: { pita: 46, baguette: 54, frena: 54, gabata: 54 },
    kebab: { pita: 44, baguette: 52, frena: 52, gabata: 52 },
    merguez: { pita: 46, baguette: 54, frena: 54, gabata: 54 },
    asado: { pita: 52, baguette: 58, frena: 58, gabata: 58 },
    entrecote: { pita: 52, baguette: 60, frena: 60, gabata: 60 },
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
    "can-cola": { unit: 10 },
    "can-zero": { unit: 10 },
    "can-fanta": { unit: 10 },
    "can-sprite": { unit: 10 },
    "bottle-cola": { unit: 12 },
    "bottle-zero": { unit: 12 },
  };

  it.each(Object.entries(expected))("prices for %s", (dishId, variants) => {
    const dish = menu.dishes.find((item) => item.id === dishId);
    expect(dish).toBeDefined();
    expect(Object.fromEntries(dish!.variants.map((variant) => [variant.id, variant.price]))).toEqual(variants);
  });

  it("burger extras are priced as supplied", () => {
    const group = menu.optionGroups.find((item) => item.id === "burger-extras");
    expect(group?.options.map((option) => option.price)).toEqual([20, 14, 8, 6]);
  });

  it("from-price picks the cheapest variant", () => {
    expect(dishFromPrice([{ price: 50 }, { price: 42 }, { price: 46 }])).toBe(42);
  });
});

describe("server-side repricing", () => {
  it("reprices a valid cart from the menu, not from the client", () => {
    const result = repriceCart(menu, validCart);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const totals = computeTotals(result.lines);
    // 2×50 + (54+20+8) + 16
    expect(totals.total).toBe(198);
    expect(totals.itemCount).toBe(4);
  });

  it("rejects a variant the dish does not have", () => {
    expect(repriceCart(menu, [choice("sabich", "baguette")]).ok).toBe(false);
  });

  it("rejects an addon from a group not linked to the dish", () => {
    expect(repriceCart(menu, [choice("schnitzel", "pita", [extras[0]])]).ok).toBe(false);
  });

  it("rejects an unknown option id", () => {
    const line = choice("hamburger", "plate", [{ groupId: "burger-extras", optionId: "gold-leaf", quantity: 1 }]);
    expect(repriceCart(menu, [line]).ok).toBe(false);
  });

  it("rejects a dish that was made unavailable", () => {
    const soldOut = { ...menu, dishes: menu.dishes.map((dish) => (dish.id === "kebab" ? { ...dish, isAvailable: false } : dish)) };
    expect(repriceCart(soldOut, [choice("kebab", "pita")]).ok).toBe(false);
  });

  it("rejects zero and absurd quantities", () => {
    expect(repriceCart(menu, [choice("kebab", "pita", [], 0)]).ok).toBe(false);
    expect(repriceCart(menu, [choice("kebab", "pita", [], 51)]).ok).toBe(false);
  });

  it("charges a repeated addon once", () => {
    const result = repriceCart(menu, [choice("hamburger", "plate", [extras[1], extras[1]])]);
    expect(result.ok && computeTotals(result.lines).total).toBe(62);
  });

  it("merges identical lines", () => {
    const result = repriceCart(menu, [choice("kebab", "pita"), choice("kebab", "pita", [], 2)]);
    expect(result.ok && result.lines.length).toBe(1);
    expect(result.ok && result.lines[0].quantity).toBe(3);
  });

  it("keeps different breads on separate lines", () => {
    const pita = resolveLine(menu, choice("schnitzel", "pita"));
    const challah = resolveLine(menu, choice("schnitzel", "challah"));
    expect(pita.ok && challah.ok && pita.line.key !== challah.line.key).toBe(true);
  });
});

describe("meals", () => {
  const mealGroups = groupsFor(menu, ["meal-fries", "meal-drink"]);

  it("prices a meal as dish plus meal", () => {
    const line = resolveLine(menu, choice("schnitzel", "pita", [], 1, { mealId: "classic-meal", mealSelections: defaultSelections(mealGroups) }));
    expect(line.ok).toBe(true);
    if (!line.ok) return;
    expect(line.line.unitPrice).toBe(72);
    expect(line.line.meal?.savings).toBe(0);
  });

  it("charges a drink upgrade once", () => {
    const line = resolveLine(
      menu,
      choice("schnitzel", "pita", [], 1, {
        mealId: "classic-meal",
        mealSelections: [
          { groupId: "meal-fries", optionId: "meal-fries", quantity: 1 },
          { groupId: "meal-drink", optionId: "meal-bottle-cola", quantity: 1 },
        ],
      }),
    );
    expect(line.ok && line.line.unitPrice).toBe(74);
  });

  it("shows a saving only against real menu prices", () => {
    const sides = [
      { groupId: "meal-fries", groupName: "צ'יפס", optionId: "meal-fries", label: "צ'יפס קריספי", quantity: 1, included: true, single: true, charge: 0 },
      { groupId: "meal-drink", groupName: "שתייה", optionId: "meal-can-cola", label: "פחית קולה", quantity: 1, included: true, single: true, charge: 0 },
    ];
    expect(mealSavings(menu, { ...menu.meals[0], price: 20 }, sides)).toBe(6);
  });
});

describe("discounts, delivery and minimum", () => {
  const repriced = repriceCart(menu, validCart);
  const lines = repriced.ok ? repriced.lines : [];

  it("applies a percentage discount to the subtotal", () => {
    const totals = computeTotals(lines, {
      promotion: { id: "p", title: "10%", description: "", percentOff: 10, isActive: true },
    });
    expect(totals.discount).toBe(19.8);
    expect(totals.total).toBe(178.2);
  });

  it("ignores inactive promotions", () => {
    expect(activePromotion([{ id: "x", title: "", description: "", percentOff: 20, isActive: false }])).toBeNull();
  });

  const zones = [
    { id: "z", city: "דימונה", fee: 15, minOrder: 80, isActive: true },
    { id: "y", city: "ירוחם", fee: 25, minOrder: 0, isActive: false },
  ];

  it("finds no zone while delivery is off", () => {
    expect(findZone({ deliveryEnabled: false, deliveryZones: zones }, "דימונה")).toBeNull();
  });

  it("finds an active zone and ignores inactive ones", () => {
    expect(findZone({ deliveryEnabled: true, deliveryZones: zones }, " דימונה ")?.fee).toBe(15);
    expect(findZone({ deliveryEnabled: true, deliveryZones: zones }, "ירוחם")).toBeNull();
  });

  it("adds the delivery fee only for delivery", () => {
    expect(computeTotals(lines, { deliveryFee: 15 }).total).toBe(213);
    expect(computeTotals(lines, { deliveryFee: 0 }).total).toBe(198);
  });

  it("uses the stricter of the global and zone minimum", () => {
    expect(effectiveMinimum({ minOrder: 50 }, zones[0])).toBe(80);
    expect(effectiveMinimum({ minOrder: 100 }, zones[0])).toBe(100);
    expect(effectiveMinimum({ minOrder: 50 }, null)).toBe(50);
  });
});
