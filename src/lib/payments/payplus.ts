import { createHmac, timingSafeEqual } from "node:crypto";

import { fromAgorot, toAgorot } from "@/lib/money";
import type {
  CreatePaymentInput,
  CreatePaymentResult,
  PaymentProvider,
  ProviderPaymentState,
  ProviderPaymentUpdate,
  RefundResult,
} from "@/lib/payments/types";

/**
 * PayPlus (payplus.co.il) — hosted payment page, server-to-server callback
 * signed with HMAC-SHA256, status lookup (IPN) and refunds.
 *
 * Docs: https://docs.payplus.co.il/reference/post_paymentpages-generatelink
 *       https://docs.payplus.co.il/reference/validate-requests-received-from-payplus
 *       https://docs.payplus.co.il/reference/post_paymentpages-ipn
 *       https://docs.payplus.co.il/reference/post_transactions-refundbytransactionuid
 *
 * Card data never touches this server: the guest pays on PayPlus's page.
 */

const SANDBOX_URL = "https://restapidev.payplus.co.il/api/v1.0";
const PRODUCTION_URL = "https://restapi.payplus.co.il/api/v1.0";

type Env = {
  apiKey?: string;
  secretKey?: string;
  pageUid?: string;
  sandbox: boolean;
};

function env(): Env {
  return {
    apiKey: process.env.PAYPLUS_API_KEY,
    secretKey: process.env.PAYPLUS_SECRET_KEY,
    pageUid: process.env.PAYPLUS_PAYMENT_PAGE_UID,
    sandbox: process.env.PAYPLUS_ENV !== "production",
  };
}

/**
 * Fail closed: on a production deployment anything other than an explicit
 * PAYPLUS_ENV=production is a misconfiguration, not a silent sandbox.
 * Charging real guests through the dev endpoint (or thinking we charge
 * while we don't) must be impossible; online payment simply turns off.
 */
export function payplusProductionMisconfigured(): boolean {
  return process.env.VERCEL_ENV === "production" && process.env.PAYPLUS_ENV !== "production";
}

/**
 * Fail closed the other way too: production keys must never run on a
 * Preview deployment, where a test order could charge a real card.
 */
export function payplusPreviewMisconfigured(): boolean {
  return process.env.VERCEL_ENV === "preview" && process.env.PAYPLUS_ENV === "production";
}

export function payplusMisconfigured(): boolean {
  return payplusProductionMisconfigured() || payplusPreviewMisconfigured();
}

/** Webhook transaction types we act on; anything else is ignored. */
const ALLOWED_TRANSACTION_TYPES = new Set(["Charge", "Refund", "Cancellation", "IPN"]);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** PayPlus `status_code` "000" is an approved charge. */
function stateFromCode(code: unknown, fallbackStatus?: unknown): ProviderPaymentState {
  const value = String(code ?? "");
  if (value === "000") return "succeeded";
  const status = String(fallbackStatus ?? "").toLowerCase();
  if (status === "cancelled" || status === "canceled") return "cancelled";
  if (value === "" && (status === "" || status === "pending")) return "pending";
  return "failed";
}

type Json = Record<string, unknown>;

function obj(value: unknown): Json {
  return value && typeof value === "object" ? (value as Json) : {};
}

function str(value: unknown): string | null {
  return typeof value === "string" && value ? value : typeof value === "number" ? String(value) : null;
}

function amount(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? toAgorot(number) : null;
}

/** Keeps identifiers and outcome; drops card holder, last digits, tokens, everything else. */
function sanitize(transaction: Json, extra: Json = {}): Record<string, unknown> {
  const pick = (source: Json, keys: string[]) =>
    Object.fromEntries(keys.filter((key) => key in source).map((key) => [key, source[key]]));
  return {
    ...pick(transaction, [
      "uid",
      "payment_page_request_uid",
      "status_code",
      "status",
      "amount",
      "currency",
      "more_info",
      "date",
      "type",
    ]),
    ...pick(extra, ["transaction_type"]),
  };
}

export class PayPlusProvider implements PaymentProvider {
  readonly name = "payplus";
  readonly label = "PayPlus";

  isConfigured(): boolean {
    if (payplusMisconfigured()) return false;
    const { apiKey, secretKey, pageUid } = env();
    return Boolean(apiKey && secretKey && pageUid);
  }

  mode(): "sandbox" | "production" {
    return env().sandbox ? "sandbox" : "production";
  }

  private async call(path: string, body: Json): Promise<Json> {
    const { apiKey, secretKey, sandbox } = env();
    if (!apiKey || !secretKey) throw new Error("PayPlus is not configured");
    if (payplusMisconfigured()) {
      throw new Error(
        "PAYPLUS_ENV must match the deployment: production only on production, sandbox elsewhere",
      );
    }
    const response = await fetch(`${sandbox ? SANDBOX_URL : PRODUCTION_URL}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": apiKey,
        "secret-key": secretKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
    const json = obj(await response.json().catch(() => ({})));
    const results = obj(json.results);
    if (!response.ok || (results.status && results.status !== "success")) {
      throw new Error(`PayPlus ${path} failed: HTTP ${response.status} ${str(results.description) ?? ""}`.trim());
    }
    return json;
  }

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const { pageUid } = env();
    const json = await this.call("/PaymentPages/generateLink", {
      payment_page_uid: pageUid,
      charge_method: 1,
      amount: fromAgorot(input.amountAgorot),
      currency_code: input.currency,
      more_info: input.paymentId,
      more_info_1: input.orderReference,
      refURL_success: input.successUrl,
      refURL_failure: input.failureUrl,
      refURL_cancel: input.cancelUrl,
      refURL_callback: input.callbackUrl,
      send_failure_callback: true,
      expiry_datetime: 30,
      customer: {
        customer_name: input.customer.name,
        phone: input.customer.phone,
        ...(input.customer.email ? { email: input.customer.email } : {}),
      },
      items: input.items.map((item) => ({
        name: item.name.slice(0, 100),
        quantity: item.quantity,
        price: fromAgorot(item.unitPriceAgorot),
      })),
    });
    const data = obj(json.data);
    const providerPaymentId = str(data.page_request_uid);
    const paymentUrl = str(data.payment_page_link);
    if (!providerPaymentId || !paymentUrl?.startsWith("https://")) {
      throw new Error("PayPlus returned no payment link");
    }
    return { providerPaymentId, paymentUrl };
  }

  verifyWebhook(rawBody: string, headers: Headers): boolean {
    const { secretKey } = env();
    if (!secretKey) return false;
    if (headers.get("user-agent") !== "PayPlus") return false;
    const received = headers.get("hash");
    if (!received) return false;

    const sign = (message: string) => createHmac("sha256", secretKey).update(message).digest("base64");
    if (safeEqual(sign(rawBody), received)) return true;
    // PayPlus signs JSON.stringify(parsedBody); a proxy may re-space the raw bytes.
    try {
      return safeEqual(sign(JSON.stringify(JSON.parse(rawBody))), received);
    } catch {
      return false;
    }
  }

  parseWebhook(rawBody: string): ProviderPaymentUpdate | null {
    let body: Json;
    try {
      body = obj(JSON.parse(rawBody));
    } catch {
      return null;
    }
    const transaction = obj(body.transaction);
    const transactionUid = str(transaction.uid);
    const pageRequestUid = str(transaction.payment_page_request_uid) ?? str(obj(body.data).page_request_uid);
    const state = stateFromCode(transaction.status_code, transaction.status);
    const type = str(body.transaction_type) ?? "Charge";
    if (!ALLOWED_TRANSACTION_TYPES.has(type)) return null;
    if (!transactionUid && !pageRequestUid) return null;
    return {
      eventKey: `${transactionUid ?? pageRequestUid}:${type}:${state}`,
      paymentId: str(transaction.more_info),
      providerPaymentId: pageRequestUid,
      providerTransactionId: transactionUid,
      state,
      amountAgorot: amount(transaction.amount),
      currency: str(transaction.currency) ?? "ILS",
      type,
      sanitized: sanitize(transaction, body),
    };
  }

  async getPaymentStatus(providerPaymentId: string): Promise<ProviderPaymentUpdate | null> {
    const json = await this.call("/PaymentPages/ipn", { payment_request_uid: providerPaymentId });
    const data = obj(json.data);
    const transactionUid = str(data.transaction_uid) ?? str(data.uid);
    const state = stateFromCode(data.status_code, data.status);
    return {
      eventKey: `ipn:${transactionUid ?? providerPaymentId}:${state}`,
      paymentId: str(data.more_info),
      providerPaymentId,
      providerTransactionId: transactionUid,
      state,
      amountAgorot: amount(data.amount),
      currency: str(data.currency) ?? str(data.currency_code) ?? "ILS",
      type: "IPN",
      sanitized: sanitize(data),
    };
  }

  async refundPayment(providerTransactionId: string, amountAgorot: number): Promise<RefundResult> {
    try {
      const json = await this.call("/Transactions/RefundByTransactionUID", {
        transaction_uid: providerTransactionId,
        amount: fromAgorot(amountAgorot),
      });
      return { ok: true, reference: str(obj(obj(json.data).transaction).uid) };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "refund failed" };
    }
  }
}
