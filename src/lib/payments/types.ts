/**
 * Internal payment interface. The order flow only talks to this shape, so the
 * provider can be swapped (PayPlus today) without touching orders.
 */

export type ProviderPaymentState = "succeeded" | "failed" | "cancelled" | "pending";

export type CreatePaymentInput = {
  /** Our Payment.id — sent to the provider and echoed back in callbacks. */
  paymentId: string;
  orderReference: string;
  amountAgorot: number;
  currency: "ILS";
  customer: { name: string; phone: string; email: string | null };
  items: { name: string; quantity: number; unitPriceAgorot: number }[];
  successUrl: string;
  failureUrl: string;
  cancelUrl: string;
  callbackUrl: string;
};

export type CreatePaymentResult = {
  providerPaymentId: string;
  paymentUrl: string;
};

/** A provider message reduced to what we act on. */
export type ProviderPaymentUpdate = {
  /** Unique per provider event — the dedupe key for webhook replay. */
  eventKey: string;
  paymentId: string | null;
  providerPaymentId: string | null;
  providerTransactionId: string | null;
  state: ProviderPaymentState;
  amountAgorot: number | null;
  currency: string | null;
  type: string;
  /** Safe-to-store subset: no card numbers, no CVV, no tokens. */
  sanitized: Record<string, unknown>;
};

export type RefundResult = { ok: true; reference: string | null } | { ok: false; error: string };

export interface PaymentProvider {
  readonly name: string;
  /** Human label for the admin. */
  readonly label: string;
  isConfigured(): boolean;
  /** "sandbox" or "production" — shown in the admin so nobody confuses the two. */
  mode(): "sandbox" | "production";
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  /** Checks authenticity of an incoming webhook against the raw body. */
  verifyWebhook(rawBody: string, headers: Headers): boolean;
  parseWebhook(rawBody: string): ProviderPaymentUpdate | null;
  /** Server-to-server lookup. Never trust a browser redirect instead of this. */
  getPaymentStatus(providerPaymentId: string): Promise<ProviderPaymentUpdate | null>;
  refundPayment(providerTransactionId: string, amountAgorot: number): Promise<RefundResult>;
}
