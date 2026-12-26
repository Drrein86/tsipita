import { describe, expect, it } from "vitest";

import { describeLine, formatOrderLine, variantDisplayLabel } from "@/lib/pricing";
import { buildOrderWhatsAppMessage } from "@/lib/orders/whatsapp-click";
import type { CartLine, PublicOrder } from "@/lib/types";

const option = (
  label: string,
  extra: Partial<CartLine["options"][number]> = {},
): CartLine["options"][number] => ({
  groupId: "g",
  groupName: "g",
  optionId: label,
  label,
  quantity: 1,
  included: false,
  single: false,
  charge: 0,
  ...extra,
});

// The owner's screenshot order: burger, no spice, confit garlic, no cabbage.
const burger: CartLine = {
  key: "b1",
  dishId: "hamburger",
  dishName: "המבורגר",
  imageUrl: null,
  variantId: "plate",
  variantLabel: "מנה",
  variantPrice: 54,
  options: [
    option("חסה", { included: true }),
    option("עגבנייה", { included: true }),
    option("מלפפון חמוץ", { included: true }),
    option("בצל", { included: true }),
    option("שום קונפי", { charge: 6 }),
    option("ללא חריף", { included: true, single: true }),
  ],
  removals: [{ groupId: "veggies", optionId: "cabbage", label: "כרוב" }],
  meal: null,
  note: "אם אפשר את הבצל בצל מטוגן",
  quantity: 1,
  unitPrice: 60,
};

const mealBurger: CartLine = {
  ...burger,
  key: "b2",
  options: [
    option("חסה", { included: true }),
    option("עגבנייה", { included: true }),
    option("מלפפון חמוץ", { included: true }),
    option("ללא חריף", { included: true, single: true }),
  ],
  removals: [
    { groupId: "veggies", optionId: "onion", label: "בצל" },
    { groupId: "veggies", optionId: "cabbage", label: "כרוב" },
  ],
  meal: {
    id: "classic-meal",
    name: "ארוחה",
    price: 26,
    savings: 0,
    options: [option("צ'יפס קריספי", { included: true }), option("פחית", { included: true })],
  },
  note: null,
  unitPrice: 80,
};

describe("order line format (positive only — רק מה עם)", () => {
  it("lists only what is in the dish; removed items simply do not appear", () => {
    const details = describeLine(burger);
    expect(details.with).toEqual(["חסה", "עגבנייה", "מלפפון חמוץ", "בצל", "שום קונפי"]);
    expect(details.with).not.toContain("כרוב");
    expect(details).not.toHaveProperty("without");
  });

  it("spice appears only when chosen, never as a negative", () => {
    const spicy = {
      ...burger,
      options: burger.options.map((o) =>
        o.label === "ללא חריף" ? { ...o, label: "חריף בינוני" } : o,
      ),
    };
    expect(describeLine(spicy).with).toContain("חריף בינוני");
    expect(formatOrderLine(spicy)).toContain("חריף בינוני");
    expect(formatOrderLine(burger)).not.toContain("חריף");
  });

  it("never renders 'עם: ללא חריף' or 'לחם: מנה'", () => {
    const text = formatOrderLine(burger);
    expect(text).not.toContain("ללא חריף");
    expect(text).not.toContain("לחם:");
    expect(text).toContain("1 × המבורגר — 60 ₪");
    expect(text).toContain("עם: חסה, עגבנייה, מלפפון חמוץ, בצל, שום קונפי");
    expect(text).not.toContain("בלי");
    expect(text).not.toContain("כרוב");
    expect(text).toContain("הערה: אם אפשר את הבצל בצל מטוגן");
  });

  it("shows a real bread choice and the meal contents", () => {
    expect(variantDisplayLabel("גבטה")).toBe("גבטה");
    expect(variantDisplayLabel("מנה")).toBeNull();
    const text = formatOrderLine({ ...mealBurger, variantLabel: "בגט" });
    expect(text).toContain("1 × ארוחה המבורגר — 80 ₪");
    expect(text).toContain("לחם: בגט");
    expect(text).not.toContain("בלי");
    expect(text).toContain("עם: חסה, עגבנייה, מלפפון חמוץ");
    expect(text).toContain("ארוחה: צ'יפס קריספי · פחית");
  });

  it("WhatsApp message matches the owner's example order, clearly", () => {
    const order: PublicOrder = {
      reference: "TS-1016",
      createdAt: "2026-12-25T23:16:00.000Z",
      status: "PENDING_CONFIRMATION",
      paymentStatus: "UNPAID",
      paymentMethod: "cash",
      customerName: "נועם",
      phone: "0503926189",
      orderType: "pickup",
      address: null,
      note: "להתקשר 5 דק לפני",
      lines: [burger, mealBurger],
      totals: { subtotal: 140, discount: 0, deliveryFee: 0, total: 140, itemCount: 2 },
      estimatedReadyAt: null,
    };
    const text = buildOrderWhatsAppMessage(order);
    expect(text).toContain("• 1 × המבורגר — 60 ₪");
    expect(text).toContain("עם: חסה, עגבנייה, מלפפון חמוץ, בצל, שום קונפי");
    expect(text).toContain("• 1 × ארוחה המבורגר — 80 ₪");
    expect(text).toContain("סכום כולל: 140 ₪");
    expect(text).not.toContain("ללא חריף");
    expect(text).not.toContain("בלי");
    expect(text).not.toContain("(מנה");
  });
});
