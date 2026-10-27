import type { OrderStatus, OrderType, PaymentStatus } from "@/lib/types";

/**
 * Business rules for order and payment state. Pure, so the admin UI, the
 * server actions and the tests agree on exactly the same transitions.
 */

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "ממתינה לתשלום",
  PENDING_CONFIRMATION: "ממתינה לאישור",
  CONFIRMED: "אושרה",
  PREPARING: "בהכנה",
  READY: "מוכנה",
  OUT_FOR_DELIVERY: "יצאה למשלוח",
  COMPLETED: "הושלמה",
  CANCELLED: "בוטלה",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: "לתשלום בקבלה",
  PENDING: "תשלום בתהליך",
  PAID: "שולם",
  FAILED: "התשלום נכשל",
  CANCELLED: "התשלום בוטל",
  REFUND_PENDING: "ממתין להחזר",
  REFUNDED: "הוחזר",
};

/** Orders the kitchen should be looking at. */
export const ACTIVE_STATUSES: OrderStatus[] = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
];

export const TERMINAL_STATUSES: OrderStatus[] = ["COMPLETED", "CANCELLED"];

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  // Only the payment flow leaves PENDING_PAYMENT (to PENDING_CONFIRMATION).
  PENDING_PAYMENT: ["CANCELLED"],
  PENDING_CONFIRMATION: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "READY", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"],
  OUT_FOR_DELIVERY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

/** Statuses an admin may move this order to. */
export function allowedNextStatuses(order: { status: OrderStatus; orderType: OrderType }): OrderStatus[] {
  return NEXT[order.status].filter((next) => {
    if (next === "OUT_FOR_DELIVERY") return order.orderType === "delivery";
    if (next === "COMPLETED" && order.status === "READY") return order.orderType === "pickup";
    return true;
  });
}

export type TransitionCheck = { ok: true } | { ok: false; error: string };

export function checkTransition(
  order: { status: OrderStatus; orderType: OrderType },
  to: OrderStatus,
  reason: string | null,
): TransitionCheck {
  if (order.status === to) return { ok: false, error: "ההזמנה כבר בסטטוס הזה" };
  if (!allowedNextStatuses(order).includes(to)) {
    return {
      ok: false,
      error: `לא ניתן לעבור מ"${ORDER_STATUS_LABELS[order.status]}" ל"${ORDER_STATUS_LABELS[to]}"`,
    };
  }
  if (to === "CANCELLED" && !reason?.trim()) {
    return { ok: false, error: "ביטול הזמנה מחייב סיבה" };
  }
  return { ok: true };
}

/** What happens to the payment when an order is cancelled. */
export function paymentAfterCancel(payment: PaymentStatus): PaymentStatus {
  switch (payment) {
    case "PAID":
      return "REFUND_PENDING";
    case "UNPAID":
    case "PENDING":
      return "CANCELLED";
    default:
      return payment;
  }
}

/** Manual payment changes an admin may record (cash collected, refund done outside the system). */
export function allowedManualPayment(payment: PaymentStatus, method: "cash" | "online"): PaymentStatus[] {
  if (method === "cash") {
    if (payment === "UNPAID") return ["PAID"];
    if (payment === "PAID" || payment === "REFUND_PENDING") return ["REFUNDED"];
    return [];
  }
  // Online: a refund issued directly in the provider's terminal is recorded here.
  if (payment === "REFUND_PENDING") return ["REFUNDED"];
  return [];
}
