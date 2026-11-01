import { describeLine, formatPrice } from "@/lib/pricing";
import type { CartLine, PublicOrder } from "@/lib/types";

/** Business WhatsApp Click-to-Chat number. Digits only, no plus, no Cloud API. */
export const BUSINESS_WHATSAPP_CHAT_NUMBER = "972508882403";

export type WhatsAppOrderShare = Pick<
  PublicOrder,
  "reference" | "customerName" | "phone" | "orderType" | "address" | "note" | "lines" | "totals" | "paymentMethod"
>;

function lineText(line: CartLine): string {
  const details = describeLine(line);
  const extras = [
    line.variantLabel,
    ...details.additions,
    ...details.removals,
    details.meal,
    line.note ? `הערה: ${line.note}` : null,
  ].filter(Boolean);
  const title = line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName;
  return `• ${line.quantity} × ${title}${extras.length ? ` (${extras.join(", ")})` : ""}`;
}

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
  const items = order.lines.length > 0 ? order.lines.map(lineText) : ["• אין פריטים"];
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
export function buildOrderWhatsAppUrl(order: WhatsAppOrderShare): string {
  return `https://wa.me/${BUSINESS_WHATSAPP_CHAT_NUMBER}?text=${encodeURIComponent(buildOrderWhatsAppMessage(order))}`;
}
