"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { CartLineRow } from "@/components/cart/cart-line-row";
import { CartSummary } from "@/components/cart/cart-summary";
import { usePricedCart } from "@/components/cart/use-priced-cart";
import { Button, ButtonLink } from "@/components/ui/button";
import { BagIcon, CloseIcon } from "@/components/ui/icons";
import type { Promotion, SiteSettings } from "@/lib/types";
import { useScrollLock } from "@/lib/scroll-lock";
import { useFocusTrap } from "@/lib/focus-trap";

const EASE = [0.22, 1, 0.36, 1] as const;

export function CartDrawer({
  settings,
  promotion,
}: {
  settings: SiteSettings;
  promotion: Promotion | null;
}) {
  const { isOpen, closeCart, priced, orderable, hasUnavailable, itemCount, clear } =
    usePricedCart();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  useScrollLock(isOpen);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  useFocusTrap(panelRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKeyDown);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    // The drawer mounts inside AnimatePresence while the dish dialog is
    // still exiting; if that exit moved focus, claim it once painted.
    const panel = panelRef.current;
    const raf = requestAnimationFrame(() => {
      if (panel && !panel.contains(document.activeElement)) {
        closeRef.current?.focus();
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown);
      // Same guard as useFocusTrap: never steal focus from a dialog that
      // opened after this drawer (e.g. editing a line from the cart).
      const current = document.activeElement;
      const ours =
        !current ||
        current === document.body ||
        (panel?.contains(current) ?? false);
      if (ours && opener?.isConnected) opener.focus();
    };
  }, [isOpen, closeCart]);

  return (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          className="fixed inset-0 z-[90]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          {/* Click-away surface — the labelled close button and Escape are the
              accessible ways out, so this stays out of the a11y tree. */}
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={closeCart}
            className="bg-coal/88 absolute inset-0 backdrop-blur-md"
          />

          <motion.aside
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label="סל הקניות"
            // Pinned to the inline start, which is the physical right in RTL,
            // so it has to travel out that way. Transforms don't mirror.
            initial={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{ duration: 0.4, ease: EASE }}
            className="border-bone/12 absolute inset-y-0 start-0 flex w-[min(28rem,94vw)] flex-col border-e bg-[linear-gradient(180deg,#1c1713,#100d0b_40%)] shadow-[24px_0_70px_-24px_rgba(0,0,0,0.95)]"
          >
            <header className="border-bone/10 flex items-center justify-between gap-3 border-b px-5 py-4">
              <div>
                <p className="eyebrow">ציפיתה</p>
                <h2 className="display-title mt-1.5 text-3xl">ההזמנה שלך</h2>
                <p className="text-ash mt-1 text-[0.85rem] font-semibold">
                  {itemCount > 0 ? (
                    <>
                      <span className="num">{itemCount}</span> פריטים בסל
                    </>
                  ) : (
                    "הסל ריק"
                  )}
                </p>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={closeCart}
                aria-label="סגירה"
                className="text-ash hover:text-bone flex h-10 w-10 items-center justify-center rounded-full"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </header>

            {priced.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
                <span className="border-bone/12 bg-bone/[0.04] text-gold flex h-24 w-24 items-center justify-center rounded-full border">
                  <BagIcon className="h-11 w-11" />
                </span>
                <div>
                  <p className="font-display text-bone text-3xl">עוד לא בחרת כלום</p>
                  <p className="text-ash mt-2 text-[0.92rem]">
                    הסל שלך ריק. נתחיל מהתפריט?
                  </p>
                </div>
                <Button
                  type="button"
                  size="lg"
                  className="w-full max-w-64"
                  onClick={() => {
                    closeCart();
                    router.push("/menu");
                  }}
                >
                  לתפריט שלנו
                </Button>
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                  <ul className="space-y-3">
                    <AnimatePresence initial={false}>
                      {priced.map((item) => (
                        <CartLineRow key={item.line.key} item={item} compact />
                      ))}
                    </AnimatePresence>
                  </ul>

                  <button
                    type="button"
                    onClick={clear}
                    className="text-ash hover:text-brand-text mt-3 flex min-h-11 items-center px-2 text-[0.88rem] font-bold underline-offset-4 transition-colors hover:underline"
                  >
                    ניקוי הסל
                  </button>
                </div>

                <footer className="border-bone/10 border-t bg-[rgba(14,11,10,0.94)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
                  <CartSummary
                    lines={orderable}
                    promotion={promotion}
                    settings={settings}
                    compact
                  />
                  {hasUnavailable ? (
                    <p role="alert" className="text-brand-text mt-2 text-[0.8rem] font-semibold">
                      יש בסל מנה שאינה זמינה. יש להסיר אותה כדי להמשיך.
                    </p>
                  ) : null}
                  {hasUnavailable || orderable.length === 0 ? (
                    <Button size="lg" className="mt-3 w-full" disabled>
                      המשך להזמנה
                    </Button>
                  ) : (
                    <ButtonLink
                      href="/checkout"
                      size="lg"
                      className="mt-3 w-full"
                      onClick={closeCart}
                    >
                      המשך להזמנה
                    </ButtonLink>
                  )}
                </footer>
              </>
            )}
          </motion.aside>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
