import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { OrderStatusView } from "@/components/checkout/order-status-view";
import { findOrderByToken, toPublicOrder } from "@/lib/orders/repo";
import { getProviderByName } from "@/lib/payments";
import { reconcilePayment } from "@/lib/payments/service";
import { getPrisma } from "@/lib/prisma";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = {
  title: "סטטוס הזמנה",
  robots: { index: false, follow: false, nocache: true },
  // The address is a private link: never pass it on to other sites.
  referrer: "no-referrer",
};

export const dynamic = "force-dynamic";

export default async function OrderStatusPage({ params, searchParams }: PageProps<"/order/[token]">) {
  const { token } = await params;
  const query = await searchParams;
  const paymentParam = typeof query.payment === "string" ? query.payment : null;
  const db = getPrisma();

  let found = await findOrderByToken(db, token);
  if (!found) notFound();

  // Back from the payment page: ask the provider directly. The redirect alone proves nothing.
  if (found.order.status === "PENDING_PAYMENT" && paymentParam) {
    const latest = await db.payment.findFirst({
      where: { orderId: found.id },
      orderBy: { createdAt: "desc" },
      select: { provider: true },
    });
    const provider = latest ? getProviderByName(latest.provider) : null;
    if (provider) {
      await reconcilePayment(db, provider, found.id);
      found = (await findOrderByToken(db, token)) ?? found;
    }
  }

  const settings = await getSettings();

  return (
    <div className="bg-grain relative min-h-[70svh] pt-12 pb-20 sm:pt-16">
      <div className="relative mx-auto max-w-2xl px-5 sm:px-6">
        <OrderStatusView
          token={token}
          initial={toPublicOrder(found.order)}
          paymentReturn={paymentParam === "return" || paymentParam === "failed" || paymentParam === "cancelled" ? paymentParam : null}
          phone={settings.phone}
          whatsapp={settings.whatsapp}
        />
      </div>
    </div>
  );
}
