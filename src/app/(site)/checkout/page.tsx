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
    <div className="bg-grain relative min-h-[70svh] pt-12 pb-20 sm:pt-16">
      <div className="section-shell relative !max-w-6xl">
        <p className="eyebrow">כמעט סיימנו</p>
        <h1 className="display-title mt-3 mb-3 text-[clamp(2.6rem,9vw,4.25rem)]">
          השלמת ההזמנה
        </h1>
        <p className="section-lead mb-9 max-w-xl">עוד שדה או שניים ואנחנו מתחילים להכין.</p>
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
