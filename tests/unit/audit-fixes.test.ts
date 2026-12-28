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
  it("drinks route lists every drink type, arayes is a main, nestea has no invented price", () => {
    const drinks = CATEGORY_ROUTES.find((r) => r.slug === "drinks");
    expect(drinks?.dishIds).toContain("can-cola");
    expect(drinks?.dishIds).toContain("bottle-zero");
    expect(seedData.dishes.find((d) => d.id === "arayes")?.categoryId).toBe("mains");
    const nestea = seedData.dishes.find((d) => d.id === "nestea");
    expect(nestea?.isAvailable).toBe(false);
    expect(nestea?.variants[0].price).toBe(0);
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
