import { describe, expect, it } from "vitest";

import { allowedManualPayment, allowedNextStatuses, checkTransition, paymentAfterCancel } from "@/lib/orders/status";

describe("order status transitions", () => {
  it("a new order can only be confirmed or cancelled", () => {
    expect(allowedNextStatuses({ status: "PENDING_CONFIRMATION", orderType: "pickup" })).toEqual(["CONFIRMED", "CANCELLED"]);
  });

  it("an unpaid online order cannot be pushed to the kitchen by hand", () => {
    expect(allowedNextStatuses({ status: "PENDING_PAYMENT", orderType: "pickup" })).toEqual(["CANCELLED"]);
  });

  it("only delivery orders go out for delivery", () => {
    expect(allowedNextStatuses({ status: "READY", orderType: "pickup" })).toEqual(["COMPLETED", "CANCELLED"]);
    expect(allowedNextStatuses({ status: "READY", orderType: "delivery" })).toEqual(["OUT_FOR_DELIVERY", "CANCELLED"]);
  });

  it("final states are final", () => {
    expect(allowedNextStatuses({ status: "COMPLETED", orderType: "pickup" })).toEqual([]);
    expect(allowedNextStatuses({ status: "CANCELLED", orderType: "delivery" })).toEqual([]);
  });

  it("rejects skipping ahead and moving backwards", () => {
    expect(checkTransition({ status: "PENDING_CONFIRMATION", orderType: "pickup" }, "READY", null).ok).toBe(false);
    expect(checkTransition({ status: "READY", orderType: "pickup" }, "PREPARING", null).ok).toBe(false);
  });

  it("requires a reason to cancel", () => {
    const order = { status: "CONFIRMED" as const, orderType: "pickup" as const };
    expect(checkTransition(order, "CANCELLED", "  ").ok).toBe(false);
    expect(checkTransition(order, "CANCELLED", "הלקוח ביקש").ok).toBe(true);
  });

  it("rejects a no-op transition", () => {
    expect(checkTransition({ status: "CONFIRMED", orderType: "pickup" }, "CONFIRMED", null).ok).toBe(false);
  });
});

describe("payment state", () => {
  it("cancelling a paid order leaves a refund to do, never silently refunded", () => {
    expect(paymentAfterCancel("PAID")).toBe("REFUND_PENDING");
    expect(paymentAfterCancel("UNPAID")).toBe("CANCELLED");
    expect(paymentAfterCancel("PENDING")).toBe("CANCELLED");
    expect(paymentAfterCancel("FAILED")).toBe("FAILED");
  });

  it("cash can be marked paid and refunded by hand", () => {
    expect(allowedManualPayment("UNPAID", "cash")).toEqual(["PAID"]);
    expect(allowedManualPayment("PAID", "cash")).toEqual(["REFUNDED"]);
  });

  it("online payments cannot be marked paid by hand", () => {
    expect(allowedManualPayment("PENDING", "online")).toEqual([]);
    expect(allowedManualPayment("FAILED", "online")).toEqual([]);
    expect(allowedManualPayment("REFUND_PENDING", "online")).toEqual(["REFUNDED"]);
  });
});
