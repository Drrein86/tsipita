"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

import { DishImage } from "@/components/menu/dish-image";
import { useMenu } from "@/components/menu/menu-provider";
import { FlameMark } from "@/components/ui/brush";
import { ButtonLink } from "@/components/ui/button";
import {
  BagIcon,
  CheckIcon,
  PinIcon,
  PlusIcon,
} from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { dishFromPrice, hasPriceRange } from "@/lib/pricing";
import type { Dish } from "@/lib/types";

const BADGE_LABELS = {
  bestseller: "הכי נמכר",
  new: "חדש",
  signature: "המנה שלנו",
} as const;

/**
 * Recommended dishes: only dishes the owner already badged in the menu,
 * shown as a swipeable rail on mobile and a grid on desktop.
 */
export function FeaturedDishes({ dishes }: { dishes: Dish[] }) {
  const { openDish } = useMenu();
  const reduceMotion = useReducedMotion();
  const featured = dishes.filter((dish) => dish.badges.length > 0).slice(0, 6);
  if (featured.length === 0) return null;

  return (
    <section
      aria-labelledby="featured-heading"
      className="relative isolate overflow-hidden py-14 sm:py-20"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_85%_0%,rgba(245,30,50,0.1),transparent_65%)]"
      />
      <div className="section-shell">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">מהתפריט</p>
            <h2 id="featured-heading" className="section-title mt-3">
              מנות נבחרות
            </h2>
          </div>
          <ButtonLink href="/menu" variant="outline" className="max-sm:hidden">
            לתפריט המלא
          </ButtonLink>
        </div>

        <ul className="scrollbar-none -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {featured.map((dish, index) => (
            <motion.li
              key={dish.id}
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.55,
                delay: (index % 3) * 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="w-[78vw] max-w-80 shrink-0 snap-start sm:w-auto sm:max-w-none"
            >
              <button
                type="button"
                onClick={() => openDish({ dishId: dish.id })}
                disabled={!dish.isAvailable}
                aria-label={
                  dish.isAvailable
                    ? `פרטים והתאמה — ${dish.name}`
                    : `${dish.name} — אזל כרגע`
                }
                className="card-surface group block w-full overflow-hidden text-start transition-[border-color,transform] duration-300 hover:-translate-y-1 hover:border-brand/45 disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:hover:translate-y-0"
              >
                <span className="relative block aspect-[16/10] overflow-hidden">
                  <span className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] motion-reduce:transform-none">
                    <DishImage
                      src={dish.imageUrl}
                      label={dish.name}
                      alt={dish.name}
                      sizes="(max-width: 640px) 80vw, (max-width: 1024px) 50vw, 33vw"
                    />
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-transparent to-black/10"
                  />
                  <span className="absolute top-3 start-3 flex flex-wrap gap-1.5">
                    {dish.badges.map((badge) => (
                      <span
                        key={badge}
                        className="text-bone rounded-full bg-[linear-gradient(135deg,#c40f22,#960b1b)] px-3 py-1.5 text-[0.72rem] font-black shadow-[0_10px_22px_-8px_rgba(245,30,50,0.9)]"
                      >
                        {BADGE_LABELS[badge]}
                      </span>
                    ))}
                  </span>
                  <span className="price-pill absolute end-3 bottom-3">
                    <Price
                      amount={dishFromPrice(dish.variants)}
                      prefix={hasPriceRange(dish.variants) ? "החל מ-" : undefined}
                      className="text-bone text-lg [&_.text-ash]:text-gold"
                    />
                  </span>
                </span>
                <span className="flex items-center justify-between gap-3 p-5">
                  <span className="min-w-0">
                    <span className="font-display text-bone block truncate text-2xl leading-tight">
                      {dish.name}
                    </span>
                    {dish.description ? (
                      <span className="text-ash mt-1 line-clamp-1 block text-[0.92rem]">
                        {dish.description}
                      </span>
                    ) : null}
                  </span>
                  <span className="bg-brand-dark text-bone flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-[0_12px_26px_-10px_rgba(245,30,50,0.9)] transition-transform group-hover:scale-105">
                    <PlusIcon className="h-5 w-5" />
                  </span>
                </span>
              </button>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** How ordering works, in three steps. Delivery wording follows settings. */
export function HowToOrder({ deliveryAvailable }: { deliveryAvailable: boolean }) {
  const steps = [
    {
      title: "בוחרים מנה ולחם",
      body: "המבורגר, כריך או בשר על האש — בפיתה, בגט, פרנה, גבטה או חלה, לפי המנה.",
    },
    {
      title: "מתאימים לטעם שלך",
      body: "מוסיפים ירקות, רטבים, חריף ותוספות, ורואים את המחיר מתעדכן מיד.",
    },
    {
      title: deliveryAvailable ? "איסוף או משלוח" : "איסוף עצמי",
      body: deliveryAvailable
        ? "שולחים את ההזמנה, מקבלים אישור, ובוחרים איסוף עצמי או משלוח."
        : "שולחים את ההזמנה, מקבלים אישור, ואוספים חם מהמסעדה.",
    },
  ];

  return (
    <section
      aria-labelledby="how-heading"
      className="surface-stone bg-grain relative isolate overflow-hidden py-14 sm:py-20"
    >
      <div className="section-shell relative">
        <p className="eyebrow">פשוט ומהיר</p>
        <h2 id="how-heading" className="section-title mt-3">
          איך מזמינים
        </h2>

        <ol className="mt-9 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="card-surface relative overflow-hidden p-6">
              <span
                aria-hidden="true"
                className="font-display text-brand-text/15 absolute -top-3 end-4 text-[5.5rem] leading-none select-none"
              >
                {index + 1}
              </span>
              <span className="bg-brand-dark text-bone num relative flex h-11 w-11 items-center justify-center rounded-full text-lg font-black shadow-[0_12px_26px_-10px_rgba(245,30,50,0.9)]">
                {index + 1}
              </span>
              <h3 className="text-bone relative mt-4 text-2xl leading-tight">
                {step.title}
              </h3>
              <p className="text-ash relative mt-2 leading-relaxed">{step.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/menu" size="lg" className="sm:min-w-52">
            להתחיל הזמנה
          </ButtonLink>
          <ButtonLink href="/#location" size="lg" variant="outline">
            מיקום ושעות
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

/** Trust band: facts already stated elsewhere on the site, nothing new. */
export function TrustBand({ address }: { address: string | null }) {
  const items = [
    { label: "כשר", Icon: CheckIcon },
    { label: "בשר על האש", Icon: null },
    { label: "לחם טרי", Icon: BagIcon },
    { label: address ?? "המרכז המסחרי, דימונה", Icon: PinIcon },
  ] as const;

  return (
    <section aria-label="למה ציפיתה" className="relative py-10 sm:py-12">
      <div className="section-shell">
        <ul className="glass-bar grid grid-cols-2 gap-x-4 gap-y-4 rounded-[1.75rem] p-5 sm:p-6 lg:grid-cols-4">
          {items.map(({ label, Icon }) => (
            <li key={label} className="flex items-center gap-3">
              <span className="bg-brand/15 text-brand-text flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
                {Icon ? (
                  <Icon className="h-5 w-5" />
                ) : (
                  <FlameMark className="h-5 w-4" />
                )}
              </span>
              <span className="text-bone font-bold leading-snug">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}


const DIMONA_LINKS = [
  { href: "/dimona/restaurants", label: "מסעדות בדימונה" },
  { href: "/menu/burger", label: "המבורגר בדימונה" },
  { href: "/menu/grilled-meat", label: "בשרים בדימונה" },
  { href: "/menu/pargit", label: "פרגית בדימונה" },
  { href: "/menu/kebab", label: "קבב בדימונה" },
  { href: "/menu/schnitzel", label: "שניצל בדימונה" },
  { href: "/menu/sabich", label: "סביח בדימונה" },
] as const;

/**
 * The plain-words section: what Tsipita is, where it is, and what people in
 * Dimona actually search for — written as copy a customer would read, with
 * links into the dish pages. Only facts stated elsewhere on the site.
 */
export function DimonaFoodSection() {
  return (
    <section
      aria-labelledby="dimona-food-heading"
      className="relative isolate overflow-hidden py-14 sm:py-20"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(55%_45%_at_15%_20%,rgba(205,169,110,0.09),transparent_65%)]"
      />
      <div className="section-shell">
        <p className="eyebrow">אוכל בדימונה</p>
        <h2 id="dimona-food-heading" className="section-title mt-3 max-w-3xl">
          מהגריל במרכז המסחרי — עד שתיים בלילה
        </h2>
        <div className="text-ash mt-5 grid max-w-4xl gap-4 text-[1.05rem] leading-relaxed sm:grid-cols-2">
          <p>
            בין המסעדות בדימונה, ציפיתה היא המקום של הבשר — כשר, במרכז
            המסחרי, ופתוח עד 02:00 בלילה: המבורגר עסיסי,
            פרגית וקבב מהגריל, שניצל טרי, סביח בפיתה, אסאדו בבישול ארוך
            ואנטריקוט על האש. כל מנה נבנית לפי הטעם שלך — פיתה, בגט, פרנה,
            גבטה או חלה, עם סלטים ורטבים שאתה בוחר.
          </p>
          <p>
            אנחנו במרכז המסחרי בדימונה, מול בנק הפועלים, פתוחים מ-11:00
            בבוקר עד 02:00 בלילה. אפשר לאכול אצלנו, לאסוף הביתה או להזמין
            משלוחי אוכל בדימונה מהאתר או בטלפון{" "}
            <a href="tel:+97286373323" className="text-bone num font-bold underline-offset-4 hover:underline">
              08-6373323
            </a>
            . כשר, חם, ויוצא מהגריל ישר ללחם.
          </p>
        </div>
        <ul aria-label="מנות מבוקשות בדימונה" className="mt-7 flex flex-wrap gap-2">
          {DIMONA_LINKS.map((link) => (
            <li key={link.href}>
              <Link href={link.href} className="chip hover:border-brand/60">
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
