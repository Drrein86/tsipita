import { createHmac, timingSafeEqual } from "node:crypto";

import type {
  CreatePaymentInput,
  CreatePaymentResult,
  PaymentProvider,
  ProviderPaymentUpdate,
  RefundResult,
} from "@/lib/payments/types";
import { publicBaseUrl } from "@/lib/site-url";

/**
 * TEST DOUBLE — not a payment provider. It exists so automated tests can drive
 * the real webhook pipeline (signature check, replay protection, amount check,
 * state changes) without a merchant account. It moves no money, and
 * `testPaymentsAllowed()` keeps it off in production.
 */

export function testPaymentsAllowed(): boolean {
  return (
    process.env.PAYMENT_PROVIDER === "test" &&
    process.env.ALLOW_TEST_PAYMENTS === "1" &&
    process.env.VERCEL_ENV !== "production" &&
    // Also off wherever NODE_ENV=production, even without Vercel's env:
    // a self-hosted production build must never run the simulator.
    process.env.NODE_ENV !== "production"
  );
}

function secret(): string {
  return process.env.TEST_PAYMENT_SECRET ?? "local-test-payment-secret";
}

export function signTestPayload(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64");
}

export class TestPaymentProvider implements PaymentProvider {
  readonly name = "test";
  readonly label = "סימולטור בדיקות (ללא כסף אמיתי)";

  isConfigured(): boolean {
    return testPaymentsAllowed();
  }

  mode(): "sandbox" {
    return "sandbox";
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const providerPaymentId = `test_${input.paymentId}`;
    const query = new URLSearchParams({
      pid: input.paymentId,
      ppid: providerPaymentId,
      amount: String(input.amountAgorot),
      ok: input.successUrl,
      fail: input.failureUrl,
    });
    return { providerPaymentId, paymentUrl: `${publicBaseUrl()}/api/payments/test/checkout?${query}` };
  }

  verifyWebhook(rawBody: string, headers: Headers): boolean {
    const received = headers.get("x-test-signature");
    if (!received) return false;
    const expected = signTestPayload(rawBody);
    const a = Buffer.from(received);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  parseWebhook(rawBody: string): ProviderPaymentUpdate | null {
    try {
      const body = JSON.parse(rawBody) as {
        eventId: string;
        paymentId: string;
        providerPaymentId: string;
        transactionId: string;
        state: ProviderPaymentUpdate["state"];
        amountAgorot: number;
        currency: string;
      };
      return {
        eventKey: body.eventId,
        paymentId: body.paymentId,
        providerPaymentId: body.providerPaymentId,
        providerTransactionId: body.transactionId,
        state: body.state,
        amountAgorot: body.amountAgorot,
        currency: body.currency,
        type: "Charge",
        sanitized: { state: body.state, amountAgorot: body.amountAgorot },
      };
    } catch {
      return null;
    }
  }

  async getPaymentStatus(): Promise<ProviderPaymentUpdate | null> {
    return null;
  }

  async refundPayment(providerTransactionId: string): Promise<RefundResult> {
    return { ok: true, reference: `refund_${providerTransactionId}` };
  }
}
