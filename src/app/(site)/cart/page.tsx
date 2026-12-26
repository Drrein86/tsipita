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
    <div className="bg-grain relative min-h-[70svh] pt-12 pb-20 sm:pt-16">
      <div className="section-shell relative !max-w-6xl">
        <p className="eyebrow">ההזמנה שלך</p>
        <h1 className="display-title mt-3 mb-3 text-[clamp(2.6rem,9vw,4.25rem)]">
          סל הקניות
        </h1>
        <p className="section-lead mb-9 max-w-xl">
          בדיקה אחרונה של המנות, הכמויות והסיכום — ואז ממשיכים להזמנה.
        </p>
        <CartPageContent
          settings={settings}
          promotion={activePromotion(menu.promotions)}
        />
      </div>
    </div>
  );
}
