import { describe, expect, it } from "vitest";
import { seedData } from "@/lib/seed";
import { CATEGORY_ROUTES } from "@/lib/seo-routes";
import { isValidIsraeliPhone } from "@/lib/utils";
import { addressSchema } from "@/lib/validation";
import { buildOrderWhatsAppUrl } from "@/lib/orders/whatsapp-click";

describe("audit fixes", () => {
  it("seed hours close Shabbat and open Motzei Shabbat", () => {
    const h = seedData.settings.openingHours;
    expect(h[5]).toEqual({ day: 5, opens: "11:00", closes: "16:00" });
    expect(h[6]).toEqual({ day: 6, opens: "19:00", closes: "02:00" });
    expect(seedData.settings.deliveryEnabled).toBe(true);
    expect(seedData.settings.deliveryZones[0].city).toBe("דימונה");
  });
  it("drinks route lists every drink type, arayes is a main, nestea is 12 and available", () => {
    const drinks = CATEGORY_ROUTES.find((r) => r.slug === "drinks");
    expect(drinks?.dishIds).toContain("can-cola");
    expect(drinks?.dishIds).toContain("bottle-zero");
    expect(seedData.dishes.find((d) => d.id === "arayes")?.categoryId).toBe("mains");
    const nestea = seedData.dishes.find((d) => d.id === "nestea");
    expect(nestea?.isAvailable).toBe(true);
    expect(nestea?.variants[0].price).toBe(12);
  });
  it("accepts +972 phone and house 12/3א", () => {
    expect(isValidIsraeliPhone("+972-50-1234567")).toBe(true);
    expect(addressSchema.safeParse({ city: "דימונה", street: "הרצל", houseNumber: "12/3א" }).success).toBe(true);
  });
  it("whatsapp number can come from admin settings", () => {
    const order = { reference: "TS-1", customerName: "א", phone: "0501234567", orderType: "pickup" as const, address: null, note: null, lines: [], totals: { subtotal: 0, discount: 0, deliveryFee: 0, total: 0, itemCount: 0 }, paymentMethod: "cash" as const };
    expect(buildOrderWhatsAppUrl(order, "050-9999999")).toContain("wa.me/972509999999");
  });
});

import { publicMenuFrom } from "@/lib/db/menu-repo";
import { categoryLinksFor } from "@/lib/seo-routes";
import type { MenuData } from "@/lib/types";

describe("text findings fixes", () => {
  it("normalises צמצורי to צ'ימיצ'ורי and drops the sauce duplicate, keeping the included salad", () => {
    const menu = {
      categories: [{ id: "mains", name: "עיקריות", tagline: null, sortOrder: 0 }],
      dishes: [],
      optionGroups: [
        {
          id: "sauces", name: "רטבים", description: null, minSelect: 0, maxSelect: null,
          options: [{ id: "s1", label: "צמצורי", price: 0, included: false, maxQuantity: 1, isAvailable: true, referenceDishId: null }],
        },
        {
          id: "veggies", name: "סלטים ותוספות", description: null, minSelect: 0, maxSelect: null,
          options: [{ id: "v1", label: "צמצורי", price: 0, included: true, maxQuantity: 1, isAvailable: true, referenceDishId: null }],
        },
      ],
      meals: [],
      promotions: [],
    } as unknown as MenuData;
    const pub = publicMenuFrom(menu);
    const labels = pub.optionGroups.flatMap((g) => g.options.map((o) => o.label));
    expect(labels).toEqual(["צ'ימיצ'ורי"]);
    expect(pub.optionGroups[1].options[0].included).toBe(true);
  });

  it("menu category count matches the sitemap category pages", () => {
    expect(categoryLinksFor(["mains", "sides", "drinks"]).length).toBe(CATEGORY_ROUTES.length);
    expect(CATEGORY_ROUTES.length).toBe(6);
  });
});
