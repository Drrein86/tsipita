"use client";

import { AnimatePresence } from "motion/react";

import { CartLineRow } from "@/components/cart/cart-line-row";
import {
  CartSkeleton,
  EmptyCartPanel,
} from "@/components/cart/cart-placeholders";
import { CartSummary } from "@/components/cart/cart-summary";
import { usePricedCart } from "@/components/cart/use-priced-cart";
import { Button, ButtonLink } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { computeTotals } from "@/lib/pricing";
import type { Promotion, SiteSettings } from "@/lib/types";

export function CartPageContent({
  settings,
  promotion,
}: {
  settings: SiteSettings;
  promotion: Promotion | null;
}) {
  const { priced, orderable, hasUnavailable, hydrated, clear } = usePricedCart();

  if (!hydrated) {
    return <CartSkeleton label="טוען את הסל" />;
  }

  if (priced.length === 0) {
    return (
      <EmptyCartPanel
        title="הסל שלך ריק"
        body="אפשר להתחיל מהמנות הכי מבוקשות בתפריט."
      />
    );
  }

  const { subtotal } = computeTotals(orderable);
  const belowMinimum = settings.minOrder > 0 && subtotal < settings.minOrder;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
      <div>
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {priced.map((item) => (
              <CartLineRow key={item.line.key} item={item} />
            ))}
          </AnimatePresence>
        </ul>

        <button
          type="button"
          onClick={clear}
          className="text-ash hover:text-brand-text mt-3 flex min-h-11 items-center px-2 text-[0.9rem] font-bold underline-offset-4 transition-colors hover:underline"
        >
          ניקוי הסל
        </button>
      </div>

      <aside className="card-surface p-6 lg:sticky lg:top-24">
        <p className="eyebrow">ההזמנה שלך</p>
        <h2 className="display-title mt-2 mb-5 text-3xl">סיכום</h2>

        <CartSummary lines={orderable} promotion={promotion} settings={settings} />

        {belowMinimum ? (
          <p className="text-brand-text mt-4 text-[0.85rem] font-semibold">
            המינימום להזמנה הוא{" "}
            <Price amount={settings.minOrder} className="text-brand-text" />
          </p>
        ) : null}
        {hasUnavailable ? (
          <p role="alert" className="text-brand-text mt-4 text-[0.85rem] font-semibold">
            יש בסל מנה שאינה זמינה. יש להסיר אותה כדי להמשיך.
          </p>
        ) : null}

        {hasUnavailable || orderable.length === 0 ? (
          <Button size="lg" className="mt-6 w-full" disabled>
            המשך להזמנה
          </Button>
        ) : (
          <ButtonLink href="/checkout" size="lg" className="mt-6 w-full">
            המשך להזמנה
          </ButtonLink>
        )}

        <ButtonLink
          href="/menu"
          variant="outline"
          className="mt-3 w-full"
        >
          להוסיף עוד משהו
        </ButtonLink>
      </aside>
    </div>
  );
}
