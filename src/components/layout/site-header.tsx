"use client";

import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";
import { BagIcon, CloseIcon, MenuIcon, PhoneIcon } from "@/components/ui/icons";
import { toInternationalPhone } from "@/lib/utils";
import { CATEGORY_ROUTES, categoryPublicPath } from "@/lib/seo-routes";
import { cn } from "@/lib/utils";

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
  const [mobileOpen, setMobileOpen] = useState(false);
  const { itemCount, hydrated, openCart } = useCart();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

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
        <div className="bg-brand text-bone relative z-50 px-4 py-2 text-center text-[0.8rem] font-semibold">
          {announcement}
        </div>
      ) : null}

      <header
        className={cn(
          "sticky top-0 z-50 w-full transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          scrolled
            ? "border-bone/10 bg-coal/80 border-b shadow-[0_8px_30px_-12px_rgba(0,0,0,0.9)] backdrop-blur-xl"
            : "border-b border-transparent bg-transparent",
        )}
      >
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
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-ash hover:text-bone relative rounded-full px-4 py-2 text-[0.95rem] font-semibold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <details className="group relative">
                  <summary className="text-ash hover:text-bone cursor-pointer list-none rounded-full px-4 py-2 text-[0.95rem] font-semibold transition-colors">
                    קטגוריות
                  </summary>
                  <ul className="border-bone/15 bg-coal absolute top-full z-50 mt-2 min-w-52 rounded-2xl border p-2 shadow-xl">
                    {CATEGORY_ROUTES.map((route) => (
                      <li key={route.slug}>
                        <Link
                          href={categoryPublicPath(route.slug)}
                          className="text-bone hover:bg-brand/15 hover:text-brand block rounded-xl px-3 py-2.5 text-sm font-bold"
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
                className="text-bone hover:border-brand/60 hover:bg-brand/10 flex h-11 items-center gap-2 rounded-full border border-transparent px-2.5 font-bold transition-colors sm:px-3"
              >
                <PhoneIcon className="h-5 w-5" />
                <span className="num hidden text-[0.95rem] md:inline">{phone}</span>
              </a>
            ) : null}
            <button
              type="button"
              onClick={openCart}
              className="text-bone hover:border-brand/60 hover:bg-brand/10 relative flex h-11 w-11 items-center justify-center rounded-full border border-transparent transition-colors"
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
                    className="bg-brand text-bone num absolute -top-0.5 end-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem] font-black"
                  >
                    {badge}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </button>

            <ButtonLink
              href="/menu"
              size="sm"
              className="hidden sm:inline-flex"
            >
              להזמנה עכשיו
            </ButtonLink>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="text-bone hover:bg-bone/5 flex h-11 w-11 items-center justify-center rounded-full lg:hidden"
              aria-label="פתיחת תפריט ניווט"
              aria-expanded={mobileOpen}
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
              aria-label="ניווט מובייל"
              className="surface-stone border-bone/10 absolute inset-y-0 end-0 flex w-[min(21rem,88vw)] flex-col border-s shadow-2xl"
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
                  className="text-ash hover:text-bone flex h-10 w-10 items-center justify-center rounded-full"
                  aria-label="סגירת התפריט"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
                <ul className="space-y-1">
                  {NAV_LINKS.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        onClick={() => setMobileOpen(false)}
                        className="text-bone hover:bg-bone/5 block rounded-xl px-3 py-3 text-lg font-bold"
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
                        className="text-bone hover:bg-bone/5 block rounded-xl px-3 py-3 text-lg font-bold"
                      >
                        {route.label}
                      </Link>
                    </li>
                  ))}
                </ul>

                {previews.length > 0 ? (
                  <div className="mt-6">
                    <p className="text-ash mb-3 text-xs font-bold tracking-[0.2em] uppercase">
                      הכי מבוקשים
                    </p>
                    <ul className="space-y-2">
                      {previews.map((preview) => (
                        <li key={preview.id}>
                          <Link
                            href={preview.href}
                            onClick={() => setMobileOpen(false)}
                            className="hover:border-brand/50 border-bone/10 bg-coal/60 flex items-center gap-3 rounded-xl border p-2"
                          >
                            <span className="bg-ink relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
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
