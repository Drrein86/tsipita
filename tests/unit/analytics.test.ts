import { describe, expect, it } from "vitest";

import {
  conversionClick,
  gaMeasurementId,
  isPrivatePath,
  pageViewParams,
  safeLinkUrl,
  safePagePath,
} from "@/lib/analytics";
import { ga4DateRanges } from "@/lib/growth/ga4";
import { contentSecurityPolicy } from "@/lib/security/csp";

describe("GA4 measurement id", () => {
  it("prefers NEXT_PUBLIC_GA_MEASUREMENT_ID and falls back to the legacy name", () => {
    expect(gaMeasurementId("G-ABC123XYZ", "G-OLD12345")).toBe("G-ABC123XYZ");
    expect(gaMeasurementId(undefined, "G-OLD12345")).toBe("G-OLD12345");
    expect(gaMeasurementId(undefined, undefined)).toBeNull();
    expect(gaMeasurementId("not-an-id", undefined)).toBeNull();
  });
});

describe("GA4 privacy", () => {
  it("never measures admin or private order links as themselves", () => {
    expect(isPrivatePath("/admin/growth")).toBe(true);
    expect(isPrivatePath("/order/secret-token")).toBe(true);
    expect(isPrivatePath("/menu")).toBe(false);
    expect(safePagePath("/order/secret-token")).toBe("/order/[token]");
  });

  it("drops the WhatsApp message text, which carries customer details", () => {
    const href = "https://wa.me/972508882403?text=%D7%A9%D7%9C%D7%95%D7%9D";
    expect(safeLinkUrl(href)).toBe("https://wa.me/972508882403");
    expect(safeLinkUrl("tel:+97286373323")).toBe("tel:");
  });
});

describe("manual page_view", () => {
  it("reports public pages with a sanitised path and location", () => {
    expect(pageViewParams("/menu", "https://www.tzipita.com")).toEqual({
      page_path: "/menu",
      page_location: "https://www.tzipita.com/menu",
    });
    expect(pageViewParams("/", "https://www.tzipita.com")?.page_path).toBe("/");
  });

  it("never reports the admin and never leaks the order token", () => {
    expect(pageViewParams("/admin", "https://www.tzipita.com")).toBeNull();
    expect(pageViewParams("/admin/growth", "https://www.tzipita.com")).toBeNull();
    const order = pageViewParams("/order/secret-token", "https://www.tzipita.com");
    expect(order).toEqual({
      page_path: "/order/[token]",
      page_location: "https://www.tzipita.com/order/[token]",
    });
    expect(JSON.stringify(order)).not.toContain("secret-token");
  });
});

describe("GA4 report date ranges", () => {
  it("spans exactly 28 days against the 28 before them, no overlap", () => {
    expect(ga4DateRanges(28)).toEqual({
      current: { startDate: "27daysAgo", endDate: "today" },
      previous: { startDate: "55daysAgo", endDate: "28daysAgo" },
    });
    expect(ga4DateRanges()).toEqual(ga4DateRanges(28));
    expect(ga4DateRanges(7)).toEqual({
      current: { startDate: "6daysAgo", endDate: "today" },
      previous: { startDate: "13daysAgo", endDate: "7daysAgo" },
    });
  });
});

describe("conversion clicks", () => {
  it("classifies order, WhatsApp, phone and checkout clicks", () => {
    expect(conversionClick("/menu", undefined)).toBe("order_click");
    expect(conversionClick("/menu/shnitzel", undefined)).toBe("order_click");
    expect(conversionClick("https://wa.me/972508882403?text=x", undefined)).toBe("whatsapp_click");
    expect(conversionClick("tel:+97286373323", undefined)).toBe("phone_click");
    expect(conversionClick("/checkout", undefined)).toBe("begin_checkout_click");
    expect(conversionClick("/privacy", undefined)).toBeNull();
  });
});

describe("content security policy", () => {
  it("lets GA4 load and report, and nothing else new", () => {
    const csp = contentSecurityPolicy("abc", { dev: false, https: true });
    expect(csp).toContain("connect-src 'self' https://www.google-analytics.com");
    expect(csp).toContain("https://*.analytics.google.com");
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  });
});
