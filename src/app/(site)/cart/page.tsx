import type { Metadata } from "next";

import { CartPageContent } from "@/components/cart/cart-page-content";
import { activePromotion } from "@/lib/pricing";
import { getPublicMenu, getSettings } from "@/lib/store";

export const metadata: Metadata = {
  title: "סל הקניות",
  description: "ההזמנה שלך בציפיתה — עדכון כמויות, תוספות וסיכום לפני התשלום.",
  robots: { index: false, follow: false },
};

export default async function CartPage() {
  const [settings, menu] = await Promise.all([getSettings(), getPublicMenu()]);

  return (
    <div className="bg-grain relative min-h-[70svh] pt-28 pb-20 sm:pt-32">
      <div className="relative mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <h1 className="text-bone mb-8 text-[clamp(2.25rem,8vw,4rem)] leading-none">
          סל הקניות
        </h1>
        <CartPageContent
          settings={settings}
          promotion={activePromotion(menu.promotions)}
        />
      </div>
    </div>
  );
}
