import type { Metadata } from "next";

import { CheckoutForm } from "@/components/checkout/checkout-form";
import { orderingState } from "@/lib/hours";
import { getPaymentProvider } from "@/lib/payments";
import { activePromotion } from "@/lib/pricing";
import { getPublicMenu, getSettings } from "@/lib/store";

export const metadata: Metadata = {
  title: "השלמת הזמנה",
  description: "השלמת ההזמנה בציפיתה — פרטי התקשרות, איסוף עצמי או משלוח.",
  robots: { index: false, follow: false },
};

/** Opening hours and payment availability are decided per request. */
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const [settings, menu] = await Promise.all([getSettings(), getPublicMenu()]);
  const ordering = orderingState(settings, new Date());
  const provider = getPaymentProvider();

  return (
    <div className="bg-grain relative min-h-[70svh] pt-28 pb-20 sm:pt-32">
      <div className="relative mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <h1 className="text-bone mb-2 text-[clamp(2.25rem,8vw,4rem)] leading-none">השלמת ההזמנה</h1>
        <p className="text-ash mb-8 max-w-xl">עוד שדה או שניים ואנחנו מתחילים להכין.</p>
        <CheckoutForm
          settings={settings}
          promotion={activePromotion(menu.promotions)}
          ordering={ordering.ok ? { ok: true } : { ok: false, message: ordering.message }}
          payment={{
            cash: settings.cashEnabled,
            online: settings.onlinePaymentEnabled && provider !== null,
            sandbox: provider?.mode() === "sandbox",
          }}
        />
      </div>
    </div>
  );
}
