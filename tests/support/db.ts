import { randomUUID } from "node:crypto";

import { PrismaClient } from "@prisma/client";

import { publicMenuFrom, readMenu } from "@/lib/db/menu-repo";
import type { PlaceOrderContext } from "@/lib/orders/place-order";
import type { PaymentProvider } from "@/lib/payments/types";
import { computeTotals, defaultSelections, groupsFor, repriceCart } from "@/lib/pricing";
import type { LineChoice } from "@/lib/types";

import { assertTestDatabase } from "./guard";

export const db = new PrismaClient({ datasourceUrl: assertTestDatabase(process.env.DATABASE_URL) });

/** Clears everything a test can create and puts the settings back to the seed defaults. */
export async function resetDatabase(): Promise<void> {
  await db.$executeRawUnsafe(
    `TRUNCATE "NotificationOutbox", "PaymentEvent", "Payment", "OrderEvent", "OrderItemOption", "OrderItem", "Order",
      "AuditLog", "AdminSession", "AdminUser", "RateLimit", "SpecialHours", "DeliveryZone" CASCADE`,
  );
  await db.businessSettings.update({
    where: { id: 1 },
    data: {
      acceptingOrders: true,
      closedMessage: null,
      pickupEnabled: true,
      deliveryEnabled: false,
      minOrderAgorot: 0,
      prepTimeMinutes: null,
      cashEnabled: true,
      onlinePaymentEnabled: false,
      notificationEmail: null,
      notificationWhatsapp: "0508882403",
      emailEnabled: true,
      whatsappEnabled: true,
      customerEmailEnabled: true,
      customerWhatsappEnabled: false,
    },
  });
  await db.openingHour.updateMany({ data: { opens: null, closes: null } });
  await db.dish.updateMany({ data: { isAvailable: true } });
}

export function context(overrides: Partial<PlaceOrderContext> = {}): PlaceOrderContext {
  return {
    db,
    now: new Date(),
    ip: `10.0.0.${Math.floor(Math.random() * 250)}`,
    provider: null,
    baseUrl: "http://localhost:3000",
    ...overrides,
  };
}

/** A real cart built from what is in the database, with the total the guest would see. */
export async function cart(items: [dishId: string, variantId: string, quantity?: number][] = [["kebab", "pita", 1]]) {
  const menu = publicMenuFrom(await readMenu(db));
  const lines: LineChoice[] = items.map(([dishId, variantId, quantity = 1]) => {
    const dish = menu.dishes.find((item) => item.id === dishId);
    return {
      dishId,
      variantId,
      selections: defaultSelections(groupsFor(menu, dish?.optionGroupIds ?? [])),
      mealId: null,
      mealSelections: [],
      note: null,
      quantity,
    };
  });
  const repriced = repriceCart(menu, lines);
  if (!repriced.ok) throw new Error(`test cart is invalid: ${repriced.error}`);
  return { lines, total: computeTotals(repriced.lines).total };
}

export async function payload(overrides: Record<string, unknown> = {}, items?: Parameters<typeof cart>[0]) {
  const { lines, total } = await cart(items);
  return {
    customerName: "בדיקה אוטומטית",
    phone: `050${Math.floor(1000000 + Math.random() * 8999999)}`,
    orderType: "pickup",
    paymentMethod: "cash",
    note: null,
    lines,
    expectedTotal: total,
    idempotencyKey: randomUUID(),
    ...overrides,
  };
}

export const failingProvider: PaymentProvider = {
  name: "test",
  label: "failing",
  isConfigured: () => true,
  mode: () => "sandbox",
  createPayment: async () => {
    throw new Error("provider down");
  },
  verifyWebhook: () => false,
  parseWebhook: () => null,
  getPaymentStatus: async () => null,
  refundPayment: async () => ({ ok: false, error: "no" }),
};
