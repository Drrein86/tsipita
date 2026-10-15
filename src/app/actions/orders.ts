"use server";

import { revalidatePath } from "next/cache";

import {
  activePromotion,
  computeTotals,
  effectiveMinimum,
  findZone,
  formatPrice,
  isDeliveryAvailable,
  repriceCart,
} from "@/lib/pricing";
import { createOrder, getPublicMenu, getSettings } from "@/lib/store";
import type { CartLine, CartTotals, Order } from "@/lib/types";
import { checkoutSchema } from "@/lib/validation";

export type SubmitOrderResult =
  | { ok: true; order: Order }
  | {
      ok: false;
      code: "invalid" | "closed" | "line_unavailable" | "minimum" | "server_error";
      error: string;
      fieldErrors?: Record<string, string>;
      /** Index of the cart line the server could not accept. */
      lineIndex?: number;
    }
  | {
      ok: false;
      code: "price_changed";
      error: string;
      /** The cart as the server priced it, so the guest can review and resend. */
      lines: CartLine[];
      totals: CartTotals;
    };

/**
 * The single entry point for placing an order. Everything that affects the
 * price — menu lookup, options, meals, discounts, delivery fee — is resolved
 * here on the server; the client payload only says *what* was chosen.
 */
export async function submitOrder(
  payload: unknown,
): Promise<SubmitOrderResult> {
  const parsed = checkoutSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return {
      ok: false,
      code: "invalid",
      error: "יש לתקן את הפרטים המסומנים ולנסות שוב",
      fieldErrors,
    };
  }

  const input = parsed.data;
  const [settings, menu] = await Promise.all([getSettings(), getPublicMenu()]);

  if (!settings.acceptingOrders) {
    return {
      ok: false,
      code: "closed",
      error: "ההזמנות סגורות כרגע. נשמח לראות אותך בהמשך.",
    };
  }

  let deliveryFee = 0;
  let zone = null;
  if (input.orderType === "delivery") {
    if (!isDeliveryAvailable(settings)) {
      return {
        ok: false,
        code: "closed",
        error: "משלוחים אינם פעילים כרגע. ניתן להזמין לאיסוף עצמי.",
      };
    }
    zone = findZone(settings, input.address?.city ?? "");
    if (!zone) {
      return {
        ok: false,
        code: "invalid",
        error: "אין משלוחים לעיר שנבחרה",
        fieldErrors: { "address.city": "אין משלוחים לעיר הזו" },
      };
    }
    deliveryFee = zone.fee;
  }

  const repriced = repriceCart(menu, input.lines);
  if (!repriced.ok) {
    return {
      ok: false,
      code: "line_unavailable",
      error: `${repriced.error}. יש לעדכן את הסל ולנסות שוב.`,
      lineIndex: repriced.index,
    };
  }

  const totals = computeTotals(repriced.lines, {
    promotion: activePromotion(menu.promotions),
    deliveryFee,
  });

  const minimum = effectiveMinimum(settings, zone);
  if (minimum > 0 && totals.subtotal < minimum) {
    return {
      ok: false,
      code: "minimum",
      error: `המינימום להזמנה ${zone ? `למשלוח ל${zone.city} ` : ""}הוא ${formatPrice(minimum)}`,
    };
  }

  // A price moved between adding to the cart and sending — show the new
  // numbers and let the guest confirm instead of charging a surprise.
  if (Math.abs(totals.total - input.expectedTotal) > 0.009) {
    return {
      ok: false,
      code: "price_changed",
      error: `המחירים בתפריט עודכנו. הסכום החדש הוא ${formatPrice(totals.total)}. יש לבדוק ולאשר שוב.`,
      lines: repriced.lines,
      totals,
    };
  }

  let order: Order;
  try {
    order = await createOrder({
      customerName: input.customerName,
      phone: input.phone,
      orderType: input.orderType,
      address: input.address,
      note: input.note,
      lines: repriced.lines,
      totals,
      paymentMethod: "cash_on_site",
    });
  } catch {
    return {
      ok: false,
      code: "server_error",
      error:
        "לא הצלחנו לשמור את ההזמנה, והיא לא נשלחה. הסל נשמר — אפשר לנסות שוב בעוד רגע.",
    };
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin");

  return { ok: true, order };
}
