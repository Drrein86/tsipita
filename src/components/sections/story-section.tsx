import Image from "next/image";

import { BRAND } from "@/lib/brand";
import { BrushStroke, BrushUnderline, SectionMark } from "@/components/ui/brush";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { EmberLight, Embers, Smoke } from "@/components/ui/smoke";

/**
 * Brand copy only — no invented history, no unverifiable quality claims.
 */
const PILLARS = [
  {
    title: "על האש",
    body: "כל מנה יוצאת מהגריל רגע לפני שהיא מגיעה אליך.",
  },
  {
    title: "לחם וסלטים",
    body: "פיתה, חלה, באגט, פרנה או ג'בטה — אתה בוחר את הבסיס.",
  },
  {
    title: "אוכל רחוב",
    body: "בלי טקסים. ביס גדול, ישר מהיד.",
  },
];

export function StorySection() {
  return (
    <section
      id="story"
      aria-labelledby="story-heading"
      className="surface-stone bg-grain relative isolate scroll-mt-24 overflow-hidden py-20 sm:py-28"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight className="opacity-80" />
        <Smoke intensity={0.4} layers={2} />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal direction="start">
            <SectionMark label="Our Story" />
            <h2
              id="story-heading"
              className="font-rough text-bone text-balance-rtl text-[clamp(2.4rem,7.5vw,4.25rem)] leading-[1.02]"
            >
              {BRAND.storyTitle}
            </h2>
            <p className="font-script text-brand relative mt-5 inline-block -rotate-2 text-4xl leading-none">
              {BRAND.slogan}
              <BrushUnderline className="text-brand/70 absolute -bottom-2 start-0 h-2.5 w-full" />
            </p>

            <p className="text-ash mt-7 max-w-lg text-lg leading-relaxed">
              ציפיתה היא מסעדת בשר על האש בדימונה. אש, גריל, לחם טרי וכריך שיוצא
              חם — זה כל הסיפור, וזה מספיק.
            </p>

            <ul className="mt-8 space-y-4">
              {PILLARS.map((pillar, index) => (
                <Reveal as="li" key={pillar.title} delay={0.1 * index}>
                  <div className="flex gap-4">
                    <span
                      aria-hidden="true"
                      className="bg-brand mt-2 h-2 w-2 shrink-0 rounded-full shadow-[0_0_12px_rgba(245,30,50,0.9)]"
                    />
                    <div>
                      <h3 className="text-bone text-xl leading-tight">
                        {pillar.title}
                      </h3>
                      <p className="text-ash mt-1 leading-relaxed">
                        {pillar.body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>

            <div className="mt-9">
              <ButtonLink href="/menu" size="lg">להזמנה עכשיו</ButtonLink>
            </div>
          </Reveal>

          <Reveal direction="end" className="relative">
            <div className="ember-glow relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-card)] sm:aspect-[4/3] lg:aspect-[4/5]">
              <div className="ken-burns absolute inset-0">
                <Image
                  src="/images/grill-fire.jpg"
                  alt="שיפודי בשר ופרגית על גחלים לוחשות"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  quality={82}
                  className="object-cover"
                />
              </div>
              <Smoke intensity={0.5} layers={1} />
              <Embers count={8} />
              <div
                aria-hidden="true"
                className="from-coal/80 absolute inset-0 bg-gradient-to-t via-transparent to-transparent"
              />
            </div>

            <span className="absolute -bottom-5 start-4 px-6 py-2 sm:start-8">
              <BrushStroke className="text-brand absolute inset-0 h-full w-full" />
              <span className="font-rough text-bone relative text-2xl">ישר מהגריל</span>
            </span>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
