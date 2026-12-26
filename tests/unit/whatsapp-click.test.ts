import { describe, expect, it } from "vitest";

import {
  BUSINESS_WHATSAPP_CHAT_NUMBER,
  buildOrderWhatsAppMessage,
  buildOrderWhatsAppUrl,
  type WhatsAppOrderShare,
} from "@/lib/orders/whatsapp-click";
import type { CartLine, PublicOrder } from "@/lib/types";

const line: CartLine = {
  key: "l1",
  dishId: "cauli",
  dishName: "כרובית מטוגנת",
  imageUrl: null,
  variantId: "pita",
  variantLabel: "פיתה",
  variantPrice: 18,
  options: [],
  removals: [],
  meal: null,
  note: "חריף",
  quantity: 2,
  unitPrice: 18,
};

const order: PublicOrder = {
  reference: "TS-1001",
  createdAt: "2027-01-05T10:00:00.000Z",
  status: "PENDING_CONFIRMATION",
  paymentStatus: "UNPAID",
  paymentMethod: "cash",
  customerName: "דנה כהן",
  phone: "0521112233",
  orderType: "pickup",
  address: null,
  note: "לא להכין עד שנתקשר",
  lines: [line],
  totals: { subtotal: 36, discount: 0, deliveryFee: 0, total: 36, itemCount: 2 },
  estimatedReadyAt: null,
};

describe("WhatsApp click-to-chat", () => {
  it("builds a Hebrew message with every kitchen field and real line breaks", () => {
    const text = buildOrderWhatsAppMessage(order);
    expect(text).toContain("TS-1001");
    expect(text).toContain("שם לקוח: דנה כהן");
    expect(text).toContain("טלפון: 0521112233");
    expect(text).toContain("סוג הזמנה: איסוף עצמי");
    expect(text).toContain("• 2 × כרובית מטוגנת — 36 ₪");
    expect(text).toContain("לחם: פיתה");
    expect(text).toContain("הערה: חריף");
    expect(text).toContain("סכום כולל: 36 ₪");
    expect(text).toContain("אמצעי תשלום: תשלום בעת הקבלה");
    expect(text).toContain("הערות: לא להכין עד שנתקשר");
    expect(text).toMatch(/\nפריטים:\n/);
    expect(text).not.toMatch(/נשלח|נשלחה/);
  });

  it("encodes Hebrew and newlines for wa.me", () => {
    const url = buildOrderWhatsAppUrl(order);
    expect(url.startsWith(`https://wa.me/${BUSINESS_WHATSAPP_CHAT_NUMBER}?text=`)).toBe(true);
    expect(BUSINESS_WHATSAPP_CHAT_NUMBER).toBe("972508882403");
    const encoded = url.slice(url.indexOf("text=") + 5);
    expect(encoded).toContain("%0A");
    expect(encoded).toContain(encodeURIComponent("שם לקוח"));
    expect(decodeURIComponent(encoded)).toBe(buildOrderWhatsAppMessage(order));
    expect(new URL(url).searchParams.get("text")).toBe(buildOrderWhatsAppMessage(order));
  });

  it("names a delivery with its address", () => {
    const delivery: WhatsAppOrderShare = {
      ...order,
      orderType: "delivery",
      paymentMethod: "online",
      note: null,
      address: {
        city: "דימונה",
        street: "הרצל",
        houseNumber: "12",
        apartment: "3",
        courierNote: null,
      },
    };
    const text = buildOrderWhatsAppMessage(delivery);
    expect(text).toContain("סוג הזמנה: משלוח — הרצל 12, 3, דימונה");
    expect(text).toContain("אמצעי תשלום: תשלום מקוון");
    expect(text).toContain("הערות: אין");
  });
});
