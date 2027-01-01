"use client";

import Image from "next/image";
import { useMenu } from "@/components/menu/menu-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { BagIcon, CheckIcon, ClockIcon, PinIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { Embers } from "@/components/ui/smoke";
import { BRAND } from "@/lib/brand";

const FACTS = [
  { label: "כשר", Icon: CheckIcon },
  { label: "יש משלוחים", Icon: BagIcon },
  { label: "פתוח 11:00–02:00", Icon: ClockIcon },
  { label: "המרכז המסחרי, מול בנק הפועלים", Icon: PinIcon },
] as const;

/**
 * Clean display type first, then the transparent burger cutout floating in
 * grill light and smoke. Mobile reads top-to-bottom (eyebrow, headline,
 * burger, trust strip, actions); desktop balances text against the burger.
 */
export function Hero({
  dishId,
  dishName,
  dishPrice,
}: {
  dishId: string;
  dishName?: string;
  dishPrice?: number;
}) {
  const { openDish } = useMenu();

  return (
    <section
      className="bg-grain relative isolate overflow-hidden"
      aria-labelledby="hero-title"
    >
      <HeroAtmosphere />

      <div className="section-shell relative z-10 grid items-center gap-2 pt-10 pb-12 sm:pt-14 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:py-16">
        <div className="relative max-w-2xl">
          <h1 className="eyebrow">ציפיתה דימונה — מסעדת בשרים כשרה, המבורגר ומשלוחים</h1>

          <h2 id="hero-title" className="display-title mt-4">
            <span className="block text-[clamp(3.4rem,14vw,5.75rem)]">
              ההמבורגר{" "}
            </span>
            {/* No whitespace-nowrap: on narrow screens the line must wrap
                instead of overflowing the viewport. */}
            <span className="block bg-[linear-gradient(100deg,#ff4657_0%,#f51e32_45%,#cda96e_115%)] bg-clip-text text-[clamp(2rem,8.2vw,3.55rem)] text-transparent">
              שלא יוצא לך מהראש
            </span>
          </h2>

          <p className="font-script text-brand-text mt-4 inline-block -rotate-2 text-[clamp(1.9rem,6vw,2.6rem)] leading-none">
            {BRAND.slogan}
          </p>

          <p className="text-ash mt-4 max-w-md text-lg leading-relaxed sm:text-xl">
            קציצה עסיסית, צריבה מושלמת וביס שאי אפשר לשכוח. במרכז המסחרי
            בדימונה צולים על הגריל, ממלאים לחם טרי, ושולחים גם הביתה —
            בדיוק כמו שאתה אוהב.
          </p>

          {/* Desktop actions sit with the text; mobile gets them after the
              burger and trust strip, in thumb reach. */}
          <div className="mt-8 hidden flex-wrap items-center gap-3 lg:flex">
            <Button
              size="lg"
              className="min-w-52"
              disabled={!dishId}
              onClick={() => openDish({ dishId })}
            >
              בא לי ביס!
            </Button>
            <ButtonLink href="/menu" size="lg" variant="outline" className="min-w-44">
              לכל התפריט
            </ButtonLink>
          </div>

          <ul
            aria-label="פרטי המסעדה"
            className="glass-bar mt-8 hidden max-w-xl grid-cols-2 gap-x-5 gap-y-3 rounded-3xl p-5 lg:grid"
          >
            {FACTS.map(({ label, Icon }) => (
              <li key={label} className="flex items-center gap-2.5 font-bold">
                <span className="bg-brand/15 text-brand-text flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[0.95rem] leading-snug">{label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-none">
          <div
            aria-hidden="true"
            className="ember-breathe hero-glow absolute inset-[6%] rounded-full bg-[radial-gradient(circle,rgba(255,150,60,0.3)_0%,rgba(245,30,50,0.2)_42%,transparent_72%)]"
          />
          <div className="hero-float relative">
            <Image
              src="/images/hero-burger.webp"
              alt="המבורגר בדימונה — ההמבורגר של ציפיתה על האש"
              width={1024}
              height={935}
              sizes="(max-width: 1024px) 90vw, 640px"
              quality={82}
              priority
              className="hero-burger-cutout pointer-events-none relative block h-auto w-full object-contain"
            />
          </div>
          {dishName && dishPrice !== undefined ? (
            <button
              type="button"
              onClick={() => openDish({ dishId })}
              className="glass-bar group absolute end-2 bottom-4 flex items-center gap-3 rounded-full py-2 ps-5 pe-2 text-start transition-transform active:scale-[0.97] sm:end-6 sm:bottom-8"
              aria-label={`הזמנת ${dishName}`}
            >
              <span>
                <span className="text-ash block text-[0.72rem] font-bold tracking-wide">
                  {dishName}
                </span>
                <Price amount={dishPrice} className="text-bone text-xl" />
              </span>
              <span className="bg-brand-dark text-bone flex h-11 w-11 items-center justify-center rounded-full text-xl font-black shadow-[0_12px_26px_-10px_rgba(245,30,50,0.9)] transition-transform group-hover:scale-105">
                +
              </span>
            </button>
          ) : null}
        </div>

        <div className="relative lg:hidden">
          <ul
            aria-label="פרטי המסעדה"
            className="glass-bar grid grid-cols-2 gap-x-4 gap-y-3 rounded-3xl p-4"
          >
            {FACTS.map(({ label, Icon }) => (
              <li key={label} className="flex items-center gap-2 font-bold">
                <span className="bg-brand/15 text-brand-text flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[0.88rem] leading-snug">{label}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-col gap-3">
            <Button
              size="lg"
              className="w-full"
              disabled={!dishId}
              onClick={() => openDish({ dishId })}
            >
              בא לי ביס!
            </Button>
            <ButtonLink href="/menu" size="lg" variant="outline" className="w-full">
              לכל התפריט
            </ButtonLink>
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="from-coal pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-24 bg-gradient-to-t to-transparent"
      />
      <Embers count={14} className="z-[2]" />
    </section>
  );
}

/** Grill light and real smoke plates. Screen blend drops the black in the photos. */
function HeroAtmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="ember-wander hero-glow absolute -bottom-[30%] left-[-10%] h-[80%] w-[90%] rounded-full bg-[radial-gradient(circle,rgba(168,14,30,0.5)_0%,rgba(90,8,16,0.2)_42%,transparent_70%)]" />
      <div className="hero-glow absolute top-[-12%] right-[-8%] h-[55%] w-[55%] rounded-full bg-[radial-gradient(circle,rgba(205,169,110,0.14)_0%,transparent_68%)]" />

      <div className="absolute inset-0 mix-blend-screen">
        <img
          src="/images/smoke-a.jpg"
          alt=""
          loading="lazy"
          className="hero-smoke-up absolute -bottom-[22%] -left-[18%] h-[140%] w-[78%] max-w-none object-cover"
        />
        <img
          src="/images/smoke-b.jpg"
          alt=""
          loading="lazy"
          className="hero-smoke-side absolute max-sm:hidden -top-[12%] -right-[24%] h-[125%] w-[92%] max-w-none object-cover"
        />
        <div className="hero-smoke-curl absolute -bottom-[28%] left-[18%] hidden h-[120%] w-[72%] md:block">
          <img
            src="/images/smoke-a.jpg"
            alt=""
            loading="lazy"
            className="h-full w-full -scale-x-100 object-cover"
          />
        </div>
      </div>
    </div>
  );
}
