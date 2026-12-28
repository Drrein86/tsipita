import { formatOrderLine, formatPrice } from "@/lib/pricing";
import type { PublicOrder } from "@/lib/types";

/** Business WhatsApp Click-to-Chat number. Digits only, no plus, no Cloud API. */
export const BUSINESS_WHATSAPP_CHAT_NUMBER = "972508882403";

export type WhatsAppOrderShare = Pick<
  PublicOrder,
  "reference" | "customerName" | "phone" | "orderType" | "address" | "note" | "lines" | "totals" | "paymentMethod"
>;


function fulfillment(order: WhatsAppOrderShare): string {
  if (order.orderType !== "delivery") return "איסוף עצמי";
  if (!order.address) return "משלוח";
  const address = [
    `${order.address.street} ${order.address.houseNumber}`,
    order.address.apartment,
    order.address.city,
  ]
    .filter(Boolean)
    .join(", ");
  return `משלוח — ${address}`;
}

/** Plain Hebrew body. The guest still has to tap Send inside WhatsApp. */
export function buildOrderWhatsAppMessage(order: WhatsAppOrderShare): string {
  const items = order.lines.length > 0 ? order.lines.map((line) => formatOrderLine(line)) : ["• אין פריטים"];
  return [
    `הזמנה ${order.reference}`,
    `שם לקוח: ${order.customerName}`,
    `טלפון: ${order.phone}`,
    `סוג הזמנה: ${fulfillment(order)}`,
    "",
    "פריטים:",
    ...items,
    "",
    `סכום כולל: ${formatPrice(order.totals.total)}`,
    `אמצעי תשלום: ${order.paymentMethod === "online" ? "תשלום מקוון" : "תשלום בעת הקבלה"}`,
    `הערות: ${order.note?.trim() || "אין"}`,
  ].join("\n");
}

/** `https://wa.me/<number>?text=` with encodeURIComponent so Hebrew and newlines survive. */
export function buildOrderWhatsAppUrl(order: WhatsAppOrderShare, whatsapp?: string | null): string {
  const digits = (whatsapp ?? "").replace(/[^\d]/g, "");
  const number = digits.startsWith("972") ? digits : digits.startsWith("0") ? `972${digits.slice(1)}` : digits || BUSINESS_WHATSAPP_CHAT_NUMBER;
  return `https://wa.me/${number}?text=${encodeURIComponent(buildOrderWhatsAppMessage(order))}`;
}
