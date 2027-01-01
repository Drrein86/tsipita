"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";
import { BagIcon, CloseIcon, MenuIcon, PhoneIcon } from "@/components/ui/icons";
import { toInternationalPhone } from "@/lib/utils";
import { CATEGORY_ROUTES, categoryPublicPath } from "@/lib/seo-routes";
import { cn } from "@/lib/utils";
import { useFocusTrap } from "@/lib/focus-trap";
import { useScrollLock } from "@/lib/scroll-lock";

export type NavPreview = {
  id: string;
  name: string;
  imageUrl: string | null;
  href: string;
};

const NAV_LINKS = [
  { href: "/menu", label: "התפריט" },
  { href: "/#story", label: "הסיפור שלנו" },
  { href: "/#location", label: "מיקום ושעות" },
] as const;

export function SiteHeader({
  previews = [],
  announcement,
  phone,
}: {
  previews?: NavPreview[];
  announcement?: string | null;
  phone?: string | null;
}) {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { itemCount, hydrated, openCart } = useCart();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useScrollLock(mobileOpen);

  // Keep Tab inside the open menu and return focus to the button that
  // opened it when it closes (Escape, close button or a link).
  const mobileNavRef = useRef<HTMLElement>(null);
  useFocusTrap(mobileNavRef, mobileOpen);
  useEffect(() => {
    if (mobileOpen) mobileNavRef.current?.focus();
  }, [mobileOpen]);

  // Navigating (back button, a link elsewhere) must never leave the menu
  // open over the new page with scroll locked.
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setMobileOpen(false);
  }

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  const badge = hydrated && itemCount > 0 ? itemCount : null;

  return (
    <>
      {announcement ? (
        <div className="text-bone relative z-50 bg-[linear-gradient(90deg,#7d0a16,#b30d20_50%,#7d0a16)] px-4 py-2 text-center text-[0.85rem] font-bold">
          {announcement}
        </div>
      ) : null}

      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b backdrop-blur-xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          scrolled
            ? "border-bone/10 bg-coal/88 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.95)]"
            : "border-bone/[0.07] bg-coal/72",
        )}
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,rgba(245,30,50,0.55),rgba(205,169,110,0.45),transparent)]"
        />
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:h-[4.5rem] sm:px-6 lg:px-8">
          <Link
            href="/"
            aria-label="ציפיתה — לדף הבית"
            className="flex shrink-0 items-center py-2.5 transition-opacity hover:opacity-85"
          >
            <Logo />
          </Link>

          <nav aria-label="ניווט ראשי" className="hidden lg:block">
            <ul className="flex items-center gap-1">
              {NAV_LINKS.map((link) => {
                const active =
                  link.href === "/menu" && pathname.startsWith("/menu");
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex min-h-11 items-center rounded-full px-4 text-[0.95rem] font-bold transition-colors",
                        active
                          ? "bg-brand-dark/15 text-bone shadow-[inset_0_0_0_1px_rgba(245,30,50,0.4)]"
                          : "text-ash hover:bg-bone/5 hover:text-bone",
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
              <li>
                <details className="group relative">
                  <summary className="text-ash hover:bg-bone/5 hover:text-bone flex min-h-11 cursor-pointer list-none items-center rounded-full px-4 text-[0.95rem] font-bold transition-colors [&::-webkit-details-marker]:hidden">
                    קטגוריות
                  </summary>
                  <ul className="glass-bar absolute top-full z-50 mt-2 min-w-56 rounded-3xl p-2">
                    {CATEGORY_ROUTES.map((route) => (
                      <li key={route.slug}>
                        <Link
                          href={categoryPublicPath(route.slug)}
                          className="text-bone hover:bg-brand-dark/15 flex min-h-11 items-center rounded-2xl px-3.5 text-[0.95rem] font-bold transition-colors"
                        >
                          {route.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            </ul>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {phone ? (
              <a
                href={`tel:${toInternationalPhone(phone)}`}
                aria-label={`חיוג לציפיתה ${phone}`}
                className="icon-circle !w-auto gap-2 px-0 font-bold max-md:!w-11 md:px-4"
              >
                <PhoneIcon className="h-5 w-5" />
                <span className="num hidden text-[0.95rem] md:inline">{phone}</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={openCart}
              className="icon-circle relative"
              aria-label={
                badge ? `סל קניות, ${badge} פריטים` : "סל קניות, הסל ריק"
              }
            >
              <BagIcon className="h-[1.35rem] w-[1.35rem]" />
              <AnimatePresence>
                {badge ? (
                  <motion.span
                    key={badge}
                    initial={reduceMotion ? undefined : { scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={reduceMotion ? undefined : { scale: 0.4, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 520, damping: 26 }}
                    className="bg-brand-dark text-bone num absolute -top-0.5 end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem] font-black"
                  >
                    {badge}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </button>

            <ButtonLink
              href="/menu"
              size="sm"
              className="hidden px-6 sm:inline-flex"
            >
              להזמנה עכשיו
            </ButtonLink>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="icon-circle lg:hidden"
              aria-label="פתיחת תפריט ניווט"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav"
            >
              <MenuIcon className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            className="fixed inset-0 z-[70] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {/* Click-away surface. The labelled close button and Escape are
                the accessible ways out, so this stays out of the a11y tree. */}
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="bg-coal/80 absolute inset-0 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />

            <motion.nav
              ref={mobileNavRef}
              id="mobile-nav"
              tabIndex={-1}
              aria-label="ניווט מובייל"
              className="surface-stone border-bone/10 absolute inset-y-0 end-0 flex w-[min(22rem,90vw)] flex-col border-s shadow-2xl outline-none"
              // Pinned to the inline end, which is the physical left in RTL,
              // so it has to travel out that way. Transforms don't mirror.
              initial={reduceMotion ? { x: 0 } : { x: "-100%" }}
              animate={{ x: 0 }}
              exit={reduceMotion ? { x: 0 } : { x: "-100%" }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="border-bone/10 flex items-center justify-between border-b px-5 py-4">
                <Logo withSlogan />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="icon-circle"
                  aria-label="סגירת התפריט"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
                <ul className="space-y-2">
                  {NAV_LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className="text-bone hover:border-brand/40 hover:bg-brand-dark/10 flex min-h-14 items-center justify-between rounded-2xl border border-bone/[0.07] bg-bone/[0.03] px-4 text-lg font-bold transition-colors"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  {CATEGORY_ROUTES.map((route) => (
                    <li key={route.slug}>
                      <Link
                        href={categoryPublicPath(route.slug)}
                        onClick={() => setMobileOpen(false)}
                        className="text-bone hover:border-brand/40 hover:bg-brand-dark/10 flex min-h-14 items-center justify-between rounded-2xl border border-bone/[0.07] bg-bone/[0.03] px-4 text-lg font-bold transition-colors"
                      >
                        {route.label}
                      </Link>
                    </li>
                  ))}
                </ul>

                {previews.length > 0 ? (
                  <div className="mt-6">
                    <p className="eyebrow mb-3">הכי מבוקשים</p>
                    <ul className="space-y-2">
                      {previews.map((preview) => (
                        <li key={preview.id}>
                          <Link
                            href={preview.href}
                            onClick={() => setMobileOpen(false)}
                            className="card-surface hover:border-brand/50 flex min-h-16 items-center gap-3 !rounded-2xl p-2.5 transition-colors"
                          >
                            <span className="bg-ink relative h-12 w-12 shrink-0 overflow-hidden rounded-xl">
                              {preview.imageUrl ? (
                                <Image
                                  src={preview.imageUrl}
                                  alt=""
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                />
                              ) : null}
                            </span>
                            <span className="text-bone text-[0.95rem] font-semibold">
                              {preview.name}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="border-bone/10 border-t p-5">
                <ButtonLink
                  href="/menu"
                  size="lg"
                  className="w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  להזמנה עכשיו
                </ButtonLink>
              </div>
            </motion.nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
