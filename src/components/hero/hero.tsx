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
          className="hero-drift hero-burger-cutout pointer-events-none relative block h-auto w-full object-contain object-left lg:absolute lg:top-[2%] lg:left-[2%] lg:h-[96%] lg:w-auto"
        />
      </div>

      <div className="relative z-10 flex flex-col justify-center px-5 pt-2 pb-8 sm:px-6 lg:absolute lg:inset-y-0 lg:left-[50%] lg:w-[min(36rem,48%)] lg:items-start lg:px-6 lg:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-1.5rem] top-[8%] hidden h-[72%] rounded-[3rem] bg-coal/55 blur-3xl lg:block"
        />
        <SprayFilter />
        <div className="relative -rotate-1 lg:-rotate-[1.5deg]">
          <h1
            id="hero-title"
            className="graffiti-title text-bone relative w-full text-[clamp(1.85rem,5.2vw,3.35rem)] leading-[0.88]"
          >
            <span className="block">ההמבורגר</span>
            <span className="graffiti-accent mt-[0.04em] block max-lg:whitespace-normal lg:whitespace-nowrap">
              שלא יוצא לך מהראש
            </span>
          </h1>
          <SprayMarks />
        </div>
        <BrushUnderline className="text-brand relative mt-2 h-3 w-40 sm:w-56" />
        <p className="graffiti-slogan font-script text-brand relative mt-3 inline-block -rotate-2 text-[clamp(1.7rem,3.2vw,2.7rem)] leading-none">
          {BRAND.slogan}
        </p>
        <p className="text-bone/90 relative mt-3 max-w-sm text-base leading-snug sm:text-lg">
          קציצה עסיסית, צריבה מושלמת וביס שאי אפשר לשכוח.
        </p>
        <ul aria-label="פרטי המסעדה" className="relative mt-4 flex flex-wrap gap-2 text-[0.82rem] font-bold">
          {["כשר", "יש משלוחים", "פתוח 11:00–02:00", "המרכז המסחרי, מול בנק הפועלים"].map((fact) => (
            <li key={fact} className="border-bone/20 bg-coal/55 text-bone rounded-full border px-3 py-1.5 backdrop-blur">
              {fact}
            </li>
          ))}
        </ul>
        <div className="relative z-10 mt-5 flex flex-row flex-wrap items-center gap-3">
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

/** Soft edge roughness so the letters read as spray, not a flat drop shadow. */
function SprayFilter() {
  return (
    <svg aria-hidden="true" className="absolute h-0 w-0 overflow-hidden">
      <filter id="hero-spray" x="-8%" y="-8%" width="116%" height="116%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" result="noise" />
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.5" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}

function SprayMarks() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 240 90"
      className="pointer-events-none absolute -top-3 -left-4 h-[4.5rem] w-28 text-brand lg:-left-6"
    >
      <circle cx="18" cy="14" r="3.2" fill="currentColor" />
      <circle cx="34" cy="8" r="1.6" fill="#F5F0E7" opacity="0.85" />
      <circle cx="212" cy="22" r="2.4" fill="currentColor" opacity="0.9" />
      <circle cx="198" cy="10" r="1.2" fill="currentColor" />
      <path
        fill="currentColor"
        d="M28 44c2 9 1 16 4 22 1.5 3 .8 7-2 8-2.8-6-1.2-12-4.2-18-1.6-4-1.8-8 .2-12zm176 6c1.8 7 1 13 3.4 18 1.2 2.4.6 6-1.8 6.4-2.2-4.5-.8-10-3.2-15-.8-3-.8-6 1.6-9.4z"
      />
    </svg>
  );
}

/** Grill light and real smoke plates. Screen blend drops the black in the photos. */
function HeroAtmosphere() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="ember-breathe hero-glow absolute top-[6%] left-[4%] h-[82%] w-[min(56rem,62%)] rounded-full bg-[radial-gradient(circle,rgba(255,150,60,0.34)_0%,rgba(245,30,50,0.2)_36%,transparent_70%)]" />
      <div className="ember-wander hero-glow absolute -bottom-[28%] left-[-8%] h-[78%] w-[88%] rounded-full bg-[radial-gradient(circle,rgba(168,14,30,0.55)_0%,rgba(90,8,16,0.22)_42%,transparent_70%)]" />
      <div className="hero-glow absolute -right-[10%] bottom-[8%] h-[46%] w-[42%] rounded-full bg-[radial-gradient(circle,rgba(245,30,50,0.22)_0%,transparent_68%)]" />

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
          className="hero-smoke-side absolute -top-[12%] -right-[24%] h-[125%] w-[92%] max-w-none object-cover"
        />
        <div className="hero-smoke-curl absolute -bottom-[28%] left-[18%] hidden h-[120%] w-[72%] md:block">
          <img src="/images/smoke-a.jpg" alt="" loading="lazy" className="h-full w-full -scale-x-100 object-cover" />
        </div>
      </div>
    </div>
  );
}
