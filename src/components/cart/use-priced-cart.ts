"use client";

import { useMemo } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { useMenu } from "@/components/menu/menu-provider";
import { lineChoiceOf, resolveLine } from "@/lib/pricing";
import type { CartLine } from "@/lib/types";

export type PricedLine = {
  line: CartLine;
  status: "ok" | "price_changed" | "unavailable";
  /** What the line cost when it was added. */
  previousUnitPrice: number;
  error?: string;
};

/**
 * The cart as the live menu prices it right now. A dish whose price changed
 * since it was added is flagged; one that is no longer on the menu is marked
 * unavailable and kept out of the totals until the guest removes it.
 */
export function usePricedCart() {
  const cart = useCart();
  const { menu } = useMenu();

  const priced = useMemo<PricedLine[]>(
    () =>
      cart.lines.map((stored) => {
        const result = resolveLine(menu, lineChoiceOf(stored));
        if (!result.ok) {
          return {
            line: stored,
            status: "unavailable",
            previousUnitPrice: stored.unitPrice,
            error: result.error,
          };
        }
        return {
          line: { ...result.line, key: stored.key },
          status:
            Math.abs(result.line.unitPrice - stored.unitPrice) > 0.009
              ? "price_changed"
              : "ok",
          previousUnitPrice: stored.unitPrice,
        };
      }),
    [cart.lines, menu],
  );

  const orderable = useMemo(
    () => priced.filter((item) => item.status !== "unavailable").map((item) => item.line),
    [priced],
  );

  return {
    ...cart,
    priced,
    orderable,
    hasUnavailable: priced.some((item) => item.status === "unavailable"),
  };
}
