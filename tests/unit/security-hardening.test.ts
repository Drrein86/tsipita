import { afterEach, describe, expect, it } from "vitest";

import { PayPlusProvider, payplusProductionMisconfigured } from "@/lib/payments/payplus";
import { testPaymentsAllowed } from "@/lib/payments/test-provider";
import { declaredBodyTooLarge, readBodyLimited } from "@/lib/security/request-body";

const ENV_KEYS = [
  "VERCEL_ENV",
  "NODE_ENV",
  "PAYPLUS_ENV",
  "PAYPLUS_API_KEY",
  "PAYPLUS_SECRET_KEY",
  "PAYPLUS_PAYMENT_PAGE_UID",
  "PAYMENT_PROVIDER",
  "ALLOW_TEST_PAYMENTS",
  "TEST_PAYMENT_SECRET",
] as const;

const saved = new Map<string, string | undefined>();

function setEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>>) {
  for (const key of ENV_KEYS) {
    if (!saved.has(key)) saved.set(key, process.env[key]);
    const value = values[key];
    if (value === undefined) delete process.env[key];
    else (process.env as Record<string, string>)[key] = value;
  }
}

afterEach(() => {
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key];
    else (process.env as Record<string, string>)[key] = value;
  }
  saved.clear();
});

describe("PayPlus fail-closed", () => {
  const keys = {
    PAYPLUS_API_KEY: "key",
    PAYPLUS_SECRET_KEY: "secret",
    PAYPLUS_PAYMENT_PAGE_UID: "page",
  };

  it("is not configured on production without PAYPLUS_ENV=production", () => {
    setEnv({ ...keys, VERCEL_ENV: "production", PAYPLUS_ENV: "sandbox" });
    expect(payplusProductionMisconfigured()).toBe(true);
    expect(new PayPlusProvider().isConfigured()).toBe(false);

    setEnv({ ...keys, VERCEL_ENV: "production", PAYPLUS_ENV: undefined });
    expect(new PayPlusProvider().isConfigured()).toBe(false);
  });

  it("is configured on production with PAYPLUS_ENV=production", () => {
    setEnv({ ...keys, VERCEL_ENV: "production", PAYPLUS_ENV: "production" });
    expect(payplusProductionMisconfigured()).toBe(false);
    expect(new PayPlusProvider().isConfigured()).toBe(true);
    expect(new PayPlusProvider().mode()).toBe("production");
  });

  it("blocks production keys on a Preview deployment", () => {
    setEnv({ ...keys, VERCEL_ENV: "preview", PAYPLUS_ENV: "production" });
    expect(new PayPlusProvider().isConfigured()).toBe(false);
  });

  it("ignores webhook transaction types outside the allowlist", () => {
    const provider = new PayPlusProvider();
    const body = (type: string) =>
      JSON.stringify({
        transaction_type: type,
        transaction: { uid: "tx1", status_code: "000", amount: 10 },
      });
    expect(provider.parseWebhook(body("Charge"))?.state).toBe("succeeded");
    expect(provider.parseWebhook(body("SomethingElse"))).toBeNull();
  });

  it("still allows sandbox outside production", () => {
    setEnv({ ...keys, VERCEL_ENV: "preview", PAYPLUS_ENV: "sandbox" });
    expect(new PayPlusProvider().isConfigured()).toBe(true);
    expect(new PayPlusProvider().mode()).toBe("sandbox");
  });
});

describe("test payment simulator fail-closed", () => {
  it("is off in a production build without an explicit development marker", () => {
    setEnv({
      PAYMENT_PROVIDER: "test",
      ALLOW_TEST_PAYMENTS: "1",
      VERCEL_ENV: undefined,
      NODE_ENV: "production",
      TEST_PAYMENT_SECRET: "unit-secret",
    });
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is on for a local production build marked development (E2E)", () => {
    setEnv({
      PAYMENT_PROVIDER: "test",
      ALLOW_TEST_PAYMENTS: "1",
      VERCEL_ENV: "development",
      NODE_ENV: "production",
      TEST_PAYMENT_SECRET: "unit-secret",
    });
    expect(testPaymentsAllowed()).toBe(true);
  });

  it("is off on Vercel production", () => {
    setEnv({
      PAYMENT_PROVIDER: "test",
      ALLOW_TEST_PAYMENTS: "1",
      VERCEL_ENV: "production",
      NODE_ENV: "development",
    });
    expect(testPaymentsAllowed()).toBe(false);
  });

  it("is on only with every opt-in outside production", () => {
    setEnv({
      PAYMENT_PROVIDER: "test",
      ALLOW_TEST_PAYMENTS: "1",
      VERCEL_ENV: "development",
      NODE_ENV: "test",
      TEST_PAYMENT_SECRET: "unit-secret",
    });
    expect(testPaymentsAllowed()).toBe(true);
  });

  it("is off without an explicit TEST_PAYMENT_SECRET (no default)", () => {
    setEnv({
      PAYMENT_PROVIDER: "test",
      ALLOW_TEST_PAYMENTS: "1",
      VERCEL_ENV: "development",
      NODE_ENV: "test",
      TEST_PAYMENT_SECRET: undefined,
    });
    expect(testPaymentsAllowed()).toBe(false);
  });
});

describe("request body limits", () => {
  it("rejects an oversized declared Content-Length before reading", async () => {
    let read = false;
    const request = {
      headers: new Headers({ "content-length": "100000" }),
      text: async () => {
        read = true;
        return "x";
      },
    };
    expect(await readBodyLimited(request, 1024)).toBeNull();
    expect(read).toBe(false);
  });

  it("rejects an invalid Content-Length", () => {
    expect(declaredBodyTooLarge(new Headers({ "content-length": "abc" }), 1024)).toBe(true);
    expect(declaredBodyTooLarge(new Headers({ "content-length": "-5" }), 1024)).toBe(true);
    expect(declaredBodyTooLarge(new Headers({ "content-length": "512" }), 1024)).toBe(false);
    expect(declaredBodyTooLarge(new Headers(), 1024)).toBe(false);
  });

  it("checks actual bytes when no length is declared", async () => {
    const body = "א".repeat(600); // 2 bytes each in UTF-8
    const request = { headers: new Headers(), text: async () => body };
    expect(await readBodyLimited(request, 1024)).toBeNull();
    expect(await readBodyLimited(request, 2048)).toBe(body);
  });
});
