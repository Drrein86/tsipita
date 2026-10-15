"use client";

import { useMenu } from "@/components/menu/menu-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { BrushUnderline } from "@/components/ui/brush";
import { Embers } from "@/components/ui/smoke";
import { BRAND } from "@/lib/brand";

/**
 * One photograph, keyed off its black field, sitting in a live grill.
 * The food is never split into layers and never replaced.
 */
export function Hero({ dishId }: { dishId: string }) {
  const { openDish } = useMenu();

  return (
    <section
      className="bg-coal relative isolate overflow-hidden lg:h-[calc(100svh-4.5rem)]"
      aria-labelledby="hero-title"
    >
      <HeroAtmosphere />

      <div className="relative z-[1] lg:contents">
        <img
          src="/images/hero-burger.png"
          alt="המבורגר על האש"
          width={1024}
          height={935}
          draggable={false}
          decoding="sync"
          fetchPriority="high"
          className="hero-drift pointer-events-none relative block h-auto w-full object-contain object-left lg:absolute lg:top-[2%] lg:left-[2%] lg:h-[96%] lg:w-auto"
        />
      </div>

      <div className="relative z-10 flex flex-col justify-center px-5 pt-1 pb-6 sm:px-6 lg:absolute lg:inset-y-0 lg:left-[54%] lg:w-[min(30rem,44%)] lg:items-end lg:px-0 lg:py-6">
        <GraffitiName className="mb-2 -rotate-6 text-[clamp(3.1rem,12vw,4.6rem)] lg:mb-3 lg:-rotate-[7deg] lg:text-[clamp(4.6rem,6.4vw,6.6rem)]" />
        <h1
          id="hero-title"
          className="font-rough text-bone text-[clamp(2.15rem,4.4vw,4.15rem)] leading-[0.92] drop-shadow-[0_10px_28px_rgba(0,0,0,0.72)]"
        >
          ההמבורגר <span className="text-brand">שלא יוצא לך מהראש</span>
        </h1>
        <BrushUnderline className="text-brand mt-1 h-3 w-36 sm:w-52" />
        <p className="font-script text-brand mt-3 inline-block -rotate-2 text-[clamp(1.65rem,3vw,2.55rem)] leading-none drop-shadow-[0_4px_16px_rgba(245,30,50,0.4)]">
          {BRAND.slogan}
        </p>
        <p className="text-bone/90 mt-3 max-w-sm text-base leading-snug sm:text-lg">
          קציצה עסיסית, צריבה מושלמת וביס שאי אפשר לשכוח.
        </p>
        <div className="mt-5 flex flex-row flex-wrap items-center gap-3">
          <Button
            size="lg"
            className="max-lg:h-12 max-lg:px-5"
            disabled={!dishId}
            onClick={() => openDish({ dishId })}
          >
            בא לי ביס!
          </Button>
          <ButtonLink href="/#menu" size="lg" variant="outline" className="max-lg:h-12 max-lg:px-5">
            לכל התפריט
          </ButtonLink>
        </div>
      </div>

      <Embers count={18} className="z-[2] max-sm:block" />
    </section>
  );
}

/** Spray-paint wordmark. The burger paints over its left edge, so the name fills the gap. */
function GraffitiName({ className }: { className?: string }) {
  return (
    <p className={`font-rough relative inline-block leading-[0.85] select-none ${className ?? ""}`}>
      <span aria-hidden="true" className="text-brand-dark absolute inset-0 translate-x-2 translate-y-2">
        {BRAND.name}
      </span>
      <span
        aria-hidden="true"
        className="absolute inset-0 -translate-x-1 text-transparent [-webkit-text-stroke:0.06em_#F51E32]"
      >
        {BRAND.name}
      </span>
      <span className="text-bone relative drop-shadow-[0_0.08em_0_rgba(0,0,0,0.8)]">{BRAND.name}</span>
      <span aria-hidden="true" className="bg-brand absolute -top-1 right-[18%] h-2 w-2 rounded-full" />
      <span aria-hidden="true" className="bg-bone absolute top-[18%] -left-2 h-1.5 w-1.5 rounded-full opacity-80" />
      <span aria-hidden="true" className="bg-brand/80 absolute right-[6%] -bottom-1 h-1 w-1 rounded-full" />
      <svg
        aria-hidden="true"
        viewBox="0 0 220 36"
        className="text-brand absolute right-[12%] -bottom-3 h-5 w-24"
      >
        <path
          fill="currentColor"
          d="M18 2c6 8 4 16 8 22 3 4 2 8-1 10-4-6-2-12-6-18-3-5-4-10-1-14zm48 4c4 10 2 16 6 20 2 3 1 7-2 8-3-6-1-12-5-18 0-4 0-8 1-10zm70 0c5 7 3 14 7 19 3 4 2 8-1 9-4-5-2-11-6-16-2-4-2-9 0-12zm46 6c3 6 2 11 5 14 2 2 1 6-2 6-3-4-1-8-4-12-1-3-1-6 1-8z"
        />
      </svg>
    </p>
  );
}

/** Grill light and real smoke plates. Screen blend drops the black in the photos. */
function HeroAtmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="ember-breathe absolute top-[6%] left-[4%] h-[82%] w-[min(56rem,62%)] rounded-full bg-[radial-gradient(circle,rgba(255,150,60,0.34)_0%,rgba(245,30,50,0.2)_36%,transparent_70%)]" />
      <div className="ember-wander absolute -bottom-[28%] left-[-8%] h-[78%] w-[88%] rounded-full bg-[radial-gradient(circle,rgba(168,14,30,0.55)_0%,rgba(90,8,16,0.22)_42%,transparent_70%)]" />
      <div className="absolute -right-[10%] bottom-[8%] h-[46%] w-[42%] rounded-full bg-[radial-gradient(circle,rgba(245,30,50,0.22)_0%,transparent_68%)]" />

      <div className="absolute inset-0 mix-blend-screen">
        <img
          src="/images/smoke-a.jpg"
          alt=""
          className="hero-smoke-up absolute -bottom-[22%] -left-[18%] h-[140%] w-[78%] max-w-none object-cover"
        />
        <img
          src="/images/smoke-b.jpg"
          alt=""
          className="hero-smoke-side absolute -top-[12%] -right-[24%] h-[125%] w-[92%] max-w-none object-cover"
        />
        <div className="hero-smoke-curl absolute -bottom-[28%] left-[18%] hidden h-[120%] w-[72%] md:block">
          <img src="/images/smoke-a.jpg" alt="" className="h-full w-full -scale-x-100 object-cover" />
        </div>
      </div>
    </div>
  );
}
