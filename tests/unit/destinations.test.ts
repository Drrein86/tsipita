import { afterEach, describe, expect, it } from "vitest";

import {
  ORDER_FROM_EMAIL_DEFAULT,
  businessEmailRecipient,
  orderFromEmail,
  ownerNotificationEmail,
} from "@/lib/notifications/destinations";

const keys = ["ORDER_FROM_EMAIL", "ORDER_NOTIFICATION_EMAIL"] as const;

afterEach(() => {
  for (const key of keys) delete process.env[key];
});

describe("orderFromEmail", () => {
  it("uses the Tzipita sender when the env is empty", () => {
    delete process.env.ORDER_FROM_EMAIL;
    expect(orderFromEmail()).toBe(ORDER_FROM_EMAIL_DEFAULT);
    expect(ORDER_FROM_EMAIL_DEFAULT).toBe("ציפיתה <orders@tzipita.com>");
  });

  it("lets the env override the default sender", () => {
    process.env.ORDER_FROM_EMAIL = "  Test <orders@example.test>  ";
    expect(orderFromEmail()).toBe("Test <orders@example.test>");
  });
});

describe("owner notification inbox", () => {
  it("prefers ORDER_NOTIFICATION_EMAIL over the admin field", () => {
    process.env.ORDER_NOTIFICATION_EMAIL = "inbox@example.test";
    expect(ownerNotificationEmail("admin@example.test")).toBe("inbox@example.test");
    expect(
      businessEmailRecipient({ notificationEmail: "admin@example.test", emailEnabled: true }),
    ).toBe("inbox@example.test");
  });

  it("emailEnabled=false stops business email even when the env inbox is set", () => {
    process.env.ORDER_NOTIFICATION_EMAIL = "inbox@example.test";
    expect(
      businessEmailRecipient({ notificationEmail: "admin@example.test", emailEnabled: false }),
    ).toBe(null);
  });

  it("falls back to the admin field only when email is enabled", () => {
    delete process.env.ORDER_NOTIFICATION_EMAIL;
    expect(businessEmailRecipient({ notificationEmail: "admin@example.test", emailEnabled: true })).toBe(
      "admin@example.test",
    );
    expect(businessEmailRecipient({ notificationEmail: "admin@example.test", emailEnabled: false })).toBe(null);
  });
});
