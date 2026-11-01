import { orderFromEmail } from "@/lib/notifications/destinations";
import type { NotificationTemplate } from "@/lib/notifications/enqueue";
import type { RenderedEmail } from "@/lib/notifications/templates";
import { toInternationalPhone } from "@/lib/utils";

/**
 * Provider calls. Each returns one of four outcomes so the worker knows
 * whether to retry: `retry` for timeouts / 429 / 5xx, `permanent` for a
 * rejected request, `not_configured` when credentials are missing.
 */
export type SendOutcome =
  | { kind: "sent"; providerMessageId: string | null }
  | { kind: "not_configured"; error: string }
  | { kind: "retry"; error: string }
  | { kind: "permanent"; error: string };

function classify(status: number): SendOutcome {
  if (status === 429 || status >= 500) return { kind: "retry", error: `provider status ${status}` };
  return { kind: "permanent", error: `provider status ${status}` };
}

function networkError(error: unknown): SendOutcome {
  return { kind: "retry", error: error instanceof Error ? error.name : "network error" };
}

/* --------------------------------------------------------------- Email --- */

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && orderFromEmail());
}

/** Resend (resend.com). `Idempotency-Key` stops a retried request from mailing twice. */
export async function sendEmail(
  to: string,
  message: RenderedEmail,
  idempotencyKey: string,
): Promise<SendOutcome> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = orderFromEmail();
  if (!apiKey || !from) return { kind: "not_configured", error: "RESEND_API_KEY / ORDER_FROM_EMAIL חסרים" };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey.slice(0, 256),
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(process.env.ORDER_REPLY_TO_EMAIL ? { reply_to: process.env.ORDER_REPLY_TO_EMAIL } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return classify(response.status);
    const body = (await response.json().catch(() => ({}))) as { id?: string };
    return { kind: "sent", providerMessageId: body.id ?? null };
  } catch (error) {
    return networkError(error);
  }
}

/* ------------------------------------------------------------ WhatsApp --- */

const WHATSAPP_TEMPLATE_ENV: Record<NotificationTemplate, string> = {
  NEW_ORDER: "WHATSAPP_TEMPLATE_NAME",
  DELIVERY_ALERT: "WHATSAPP_TEMPLATE_NAME",
  ORDER_RECEIVED: "WHATSAPP_CUSTOMER_TEMPLATE_RECEIVED",
  ORDER_READY: "WHATSAPP_CUSTOMER_TEMPLATE_UPDATE",
  ORDER_CANCELLED: "WHATSAPP_CUSTOMER_TEMPLATE_UPDATE",
  ORDER_REFUNDED: "WHATSAPP_CUSTOMER_TEMPLATE_UPDATE",
};

export function whatsappConfigured(template: NotificationTemplate = "NEW_ORDER"): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN &&
      process.env.WHATSAPP_PHONE_NUMBER_ID &&
      process.env[WHATSAPP_TEMPLATE_ENV[template]],
  );
}

/**
 * Meta WhatsApp Cloud API. Business-initiated messages must use a template
 * approved in WhatsApp Manager; free text only works inside a 24h service
 * window, which an order notice can't rely on.
 */
export async function sendWhatsApp(
  to: string,
  template: NotificationTemplate,
  parameters: string[],
): Promise<SendOutcome> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env[WHATSAPP_TEMPLATE_ENV[template]];
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || "he";
  const version = process.env.WHATSAPP_GRAPH_VERSION || "v21.0";
  if (!token || !phoneNumberId || !templateName) {
    return { kind: "not_configured", error: `WhatsApp לא מחובר (${WHATSAPP_TEMPLATE_ENV[template]})` };
  }

  try {
    const response = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toInternationalPhone(to).replace(/^\+/, ""),
        type: "template",
        template: {
          name: templateName,
          language: { code: language },
          components: [
            { type: "body", parameters: parameters.map((text) => ({ type: "text", text })) },
          ],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return classify(response.status);
    const body = (await response.json().catch(() => ({}))) as { messages?: { id?: string }[] };
    return { kind: "sent", providerMessageId: body.messages?.[0]?.id ?? null };
  } catch (error) {
    return networkError(error);
  }
}
