"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";

import { useCart } from "@/components/cart/cart-provider";
import { BagIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";

/**
 * Mobile-only floating order bar: once something is in the cart, the way to
 * checkout is always one thumb-tap away, with the running total in sight.
 * Hidden on cart/checkout/order pages and while the drawer is open.
 */
export function StickyCartBar() {
  const { hydrated, itemCount, subtotal, isOpen, openCart } = useCart();
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const onOrderFlow =
    pathname.startsWith("/checkout") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/order/");
  const visible = hydrated && itemCount > 0 && !isOpen && !onOrderFlow;

  return (
    <>
      {/* In-flow room so the floating bar never covers the footer's end. */}
      {visible ? <div aria-hidden="true" className="h-24 sm:hidden" /> : null}
      <AnimatePresence>
      {visible ? (
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { y: 90, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[60] sm:hidden"
        >
          <button
            type="button"
            onClick={openCart}
            aria-label={`צפייה בהזמנה, ${itemCount} פריטים`}
            className="text-bone flex h-16 w-full items-center justify-between rounded-[1.4rem] border border-white/15 bg-[linear-gradient(135deg,#c40f22,#a80e1e_60%,#7d0a16)] px-5 font-black shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_22px_48px_-16px_rgba(245,30,50,0.85)] transition-transform active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <span className="relative">
                <BagIcon className="h-6 w-6" />
                <span className="bg-bone text-brand-text num absolute -top-2 -end-2 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem]">
                  {itemCount}
                </span>
              </span>
              לצפייה בהזמנה
            </span>
            <Price amount={subtotal} className="text-lg [&_.text-ash]:text-bone/80" />
          </button>
        </motion.div>
      ) : null}
      </AnimatePresence>
    </>
  );
}
