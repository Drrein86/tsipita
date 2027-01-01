import { after, type NextRequest } from "next/server";

import { log } from "@/lib/log";
import { processOutbox } from "@/lib/notifications/worker";
import { getProviderByName } from "@/lib/payments";
import { applyPaymentUpdate } from "@/lib/payments/service";
import { getPrisma } from "@/lib/prisma";
import { readBodyLimited } from "@/lib/security/request-body";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;

/**
 * Server-to-server payment callbacks. The signature is checked against the raw
 * body before anything is parsed; replays are absorbed by the PaymentEvent
 * unique key; the amount is compared with what we charged.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/payments/[provider]/webhook">) {
  const { provider: name } = await ctx.params;
  const provider = getProviderByName(name);
  if (!provider) return new Response("not found", { status: 404 });

  // Content-Length is checked before the body is read into memory.
  const rawBody = await readBodyLimited(request, MAX_BODY_BYTES);
  if (rawBody === null || rawBody.length === 0) {
    return new Response("bad request", { status: 400 });
  }
  if (!provider.verifyWebhook(rawBody, request.headers)) {
    log.warn("payment.webhook_bad_signature", { provider: provider.name });
    return new Response("unauthorized", { status: 401 });
  }

  const update = provider.parseWebhook(rawBody);
  if (!update) {
    log.warn("payment.webhook_unparsable", { provider: provider.name });
    return new Response("bad request", { status: 400 });
  }

  try {
    const db = getPrisma();
    const result = await applyPaymentUpdate(db, provider, update);
    log.info("payment.webhook", { provider: provider.name, outcome: result.outcome, state: update.state });
    if (result.outcome === "applied") {
      after(async () => {
        try {
          await processOutbox(getPrisma(), { orderId: result.orderId });
        } catch (error) {
          log.error("outbox.after_failed", { error: error instanceof Error ? error : String(error) });
        }
      });
    }
    // Rejected events are logged and kept; a retry of the same message won't change the answer.
    return Response.json({ received: true });
  } catch (error) {
    log.error("payment.webhook_failed", {
      provider: provider.name,
      error: error instanceof Error ? error : String(error),
    });
    // Non-2xx so the provider retries later.
    return new Response("error", { status: 500 });
  }
}
