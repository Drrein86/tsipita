"use client";

import { Price } from "@/components/ui/price";
import { activePromotion, computeTotals, isDeliveryAvailable } from "@/lib/pricing";
import type { CartLine, Promotion, SiteSettings } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Subtotal, any real promotion, and the total. Delivery fees depend on the
 * city, which is only known at checkout, so before that they are described
 * rather than guessed.
 */
export function CartSummary({
  lines,
  promotion,
  settings,
  deliveryFee,
  compact = false,
}: {
  lines: CartLine[];
  promotion: Promotion | null;
  settings: Pick<SiteSettings, "deliveryEnabled" | "deliveryZones">;
  /** Known fee for the chosen zone; undefined until a city is picked. */
  deliveryFee?: number;
  compact?: boolean;
}) {
  const live = promotion ? activePromotion([promotion]) : null;
  const totals = computeTotals(lines, { promotion: live, deliveryFee });

  return (
    <dl className={cn("space-y-2.5", compact ? "text-[0.95rem]" : "text-base")}>
      <div className="flex items-baseline justify-between">
        <dt className="text-ash">סכום ביניים</dt>
        <dd>
          <Price amount={totals.subtotal} className="text-bone" />
        </dd>
      </div>
      {live && totals.discount > 0 ? (
        <div className="flex items-baseline justify-between">
          <dt className="text-smoke-gold">{live.title}</dt>
          <dd className="text-smoke-gold">
            −<Price amount={totals.discount} />
          </dd>
        </div>
      ) : null}
      {deliveryFee !== undefined ? (
        <div className="flex items-baseline justify-between">
          <dt className="text-ash">דמי משלוח</dt>
          <dd>
            {deliveryFee > 0 ? (
              <Price amount={deliveryFee} className="text-bone" />
            ) : (
              <span className="text-bone">ללא עלות</span>
            )}
          </dd>
        </div>
      ) : isDeliveryAvailable(settings) ? (
        <p className="text-ash/75 text-[0.75rem]">
          בהזמנת משלוח, דמי המשלוח נקבעים לפי העיר בשלב הבא.
        </p>
      ) : null}
      <div aria-hidden="true" className="rule-ember !mt-4" />
      <div className="flex items-baseline justify-between pt-1">
        <dt className="font-display text-bone text-xl">סה״כ לתשלום</dt>
        <dd>
          <Price
            amount={totals.total}
            className={cn("text-bone", compact ? "text-[1.7rem]" : "text-[2rem]")}
          />
        </dd>
      </div>
    </dl>
  );
}
