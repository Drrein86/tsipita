import { describe, expect, it } from "vitest";

import { isValidIsraeliPhone, toInternationalPhone } from "@/lib/utils";
import { checkoutSchema, loginSchema, specialHourSchema } from "@/lib/validation";

const line = {
  dishId: "kebab",
  variantId: "pita",
  selections: [],
  mealId: null,
  mealSelections: [],
  note: null,
  quantity: 1,
};

const base = {
  customerName: "דני כהן",
  phone: "050-1234567",
  orderType: "pickup" as const,
  paymentMethod: "cash" as const,
  lines: [line],
  expectedTotal: 44,
  idempotencyKey: "6f1c1d4e-6c55-4f43-9a8e-2f3c0e7c9b10",
};

describe("phone numbers", () => {
  it("accepts Israeli mobile and landline numbers", () => {
    expect(isValidIsraeliPhone("050-1234567")).toBe(true);
    expect(isValidIsraeliPhone("08-6543210")).toBe(true);
  });

  it("rejects short and foreign numbers", () => {
    expect(isValidIsraeliPhone("12345")).toBe(false);
    expect(isValidIsraeliPhone("+1 555 0100")).toBe(false);
  });

  it("converts to the international format WhatsApp needs", () => {
    expect(toInternationalPhone("0508882403")).toBe("+972508882403");
    expect(toInternationalPhone("+972-50-888-2403")).toBe("+972508882403");
  });
});

describe("checkout payload", () => {
  it("accepts a valid pickup order and drops any address", () => {
    const parsed = checkoutSchema.safeParse({ ...base, address: { city: "x" } });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.address).toBeNull();
  });

  it("rejects an empty cart", () => {
    expect(checkoutSchema.safeParse({ ...base, lines: [] }).success).toBe(false);
  });

  it("rejects a bad phone number", () => {
    expect(checkoutSchema.safeParse({ ...base, phone: "123" }).success).toBe(false);
  });

  it("rejects a missing payment method", () => {
    const { paymentMethod: _omit, ...rest } = base;
    expect(checkoutSchema.safeParse(rest).success).toBe(false);
  });

  it("requires a full address for delivery", () => {
    const result = checkoutSchema.safeParse({ ...base, orderType: "delivery" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues.some((issue) => issue.path[0] === "address")).toBe(true);
  });

  it("accepts a delivery address", () => {
    const address = { city: "דימונה", street: "הרצל", houseNumber: "12א", apartment: "3", courierNote: null };
    expect(checkoutSchema.safeParse({ ...base, orderType: "delivery", address }).success).toBe(true);
  });

  it("validates an optional email", () => {
    expect(checkoutSchema.safeParse({ ...base, email: "" }).success).toBe(true);
    expect(checkoutSchema.safeParse({ ...base, email: "not-an-email" }).success).toBe(false);
    const parsed = checkoutSchema.safeParse({ ...base, email: "Dani@Example.com" });
    expect(parsed.success && parsed.data.email).toBe("dani@example.com");
  });

  it("requires an idempotency key", () => {
    expect(checkoutSchema.safeParse({ ...base, idempotencyKey: "1" }).success).toBe(false);
  });

  it("caps quantities and notes", () => {
    expect(checkoutSchema.safeParse({ ...base, lines: [{ ...line, quantity: 51 }] }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, note: "א".repeat(301) }).success).toBe(false);
  });
});

describe("admin forms", () => {
  it("normalises the login email", () => {
    const parsed = loginSchema.safeParse({ email: " Owner@Example.com ", password: "x" });
    expect(parsed.success && parsed.data.email).toBe("owner@example.com");
  });

  it("special hours need times unless closed", () => {
    expect(specialHourSchema.safeParse({ date: "2027-04-22", label: "פסח", isClosed: true, opens: null, closes: null }).success).toBe(true);
    expect(specialHourSchema.safeParse({ date: "2027-04-22", label: "", isClosed: false, opens: null, closes: null }).success).toBe(false);
    expect(specialHourSchema.safeParse({ date: "2027-04-22", label: "", isClosed: false, opens: "25:00", closes: "14:00" }).success).toBe(false);
  });
});
