import type { Metadata } from "next";

import { OrderConfirmation } from "@/components/checkout/order-confirmation";
import { getSettings } from "@/lib/store";

export const metadata: Metadata = {
  title: "ההזמנה נשלחה",
  robots: { index: false, follow: false },
};

export default async function OrderConfirmedPage() {
  const settings = await getSettings();

  return (
    <div className="bg-grain relative flex min-h-[80svh] items-center pt-28 pb-20 sm:pt-32">
      <div className="relative mx-auto w-full max-w-2xl px-5 sm:px-6">
        <OrderConfirmation settings={settings} />
      </div>
    </div>
  );
}
