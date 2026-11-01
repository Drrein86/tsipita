import { describe, expect, it } from "vitest";

import { escapeHtml, renderEmail, whatsappParameters } from "@/lib/notifications/templates";
import { backoffSeconds } from "@/lib/notifications/worker";
import type { Order } from "@/lib/types";

const order: Order = {
  id: "o1",
  reference: "TS-1001",
  number: 1001,
  createdAt: "2027-01-05T10:00:00.000Z",
  status: "PENDING_CONFIRMATION",
  paymentStatus: "UNPAID",
  paymentMethod: "cash",
  customerName: `<img src=x onerror=alert(1)>`,
  phone: "0501234567",
  email: null,
  orderType: "pickup",
  address: null,
  note: `</div><script>alert(1)</script>`,
  lines: [],
  totals: { subtotal: 44, discount: 0, deliveryFee: 0, total: 44, itemCount: 1 },
  promotionTitle: null,
  estimatedReadyAt: null,
  cancelReason: `<b>x</b>`,
};

const business = { businessName: "ציפיתה", phone: "08-637-3323", siteUrl: "https://example.test" };

describe("email templates", () => {
  it("escapes everything the guest typed", () => {
    for (const template of ["NEW_ORDER", "ORDER_RECEIVED", "ORDER_CANCELLED"] as const) {
      const { html } = renderEmail(template, { ...order, status: template === "ORDER_CANCELLED" ? "CANCELLED" : order.status }, business, "https://example.test/order/t");
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("<img src=x");
      expect(html).not.toContain("<b>x</b>");
    }
  });

  it("is Hebrew, right-to-left and names the order", () => {
    const email = renderEmail("NEW_ORDER", order, business, null);
    expect(email.html).toContain('dir="rtl"');
    expect(email.subject).toContain("TS-1001");
    expect(email.text).toContain("TS-1001");
  });

  it("the owner alert lists the kitchen fields separately from the guest confirmation", () => {
    const owner = renderEmail("NEW_ORDER", order, business, null);
    const guest = renderEmail("ORDER_RECEIVED", order, business, "https://example.test/order/t");
    for (const label of ["מספר הזמנה", "שם לקוח", "טלפון", "סוג הזמנה", "אמצעי תשלום", "סכום", "הערות"]) {
      expect(owner.text).toContain(label);
    }
    expect(owner.text).toContain("איסוף עצמי");
    expect(owner.text).toContain("תשלום בעת הקבלה");
    expect(owner.subject).toMatch(/הזמנה חדשה/);
    expect(guest.subject).toMatch(/קיבלנו את ההזמנה/);
    expect(guest.html).not.toContain("שם לקוח");
  });

  it("only the guest's email carries the private status link", () => {
    expect(renderEmail("NEW_ORDER", order, business, null).html).not.toContain("/order/");
    expect(renderEmail("ORDER_RECEIVED", order, business, "https://example.test/order/t").html).toContain("/order/t");
  });

  it("escape helper covers quotes and ampersands", () => {
    expect(escapeHtml(`"'&<>`)).toBe("&quot;&#39;&amp;&lt;&gt;");
  });
});

describe("whatsapp template parameters", () => {
  it("never sends an empty parameter (Meta rejects them)", () => {
    const params = whatsappParameters("NEW_ORDER", { ...order, note: null, lines: [] });
    expect(params.every((value) => value.length > 0)).toBe(true);
  });

  it("flattens newlines, which template parameters may not contain", () => {
    const params = whatsappParameters("NEW_ORDER", { ...order, note: "שורה\nשנייה" });
    expect(params.some((value) => value.includes("\n"))).toBe(false);
  });
});

describe("retry backoff", () => {
  it("backs off and then stays at the longest delay", () => {
    expect([1, 2, 3, 4, 5, 9].map(backoffSeconds)).toEqual([60, 300, 900, 3600, 10800, 10800]);
  });
});
