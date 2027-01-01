import Image from "next/image";

import { BRAND } from "@/lib/brand";
import { SectionMark } from "@/components/ui/brush";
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
    body: "פיתה, חלה, בגט, פרנה או גבטה — אתה בוחר את הבסיס.",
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
      className="surface-stone bg-grain relative isolate scroll-mt-24 overflow-hidden py-16 sm:py-24"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight className="opacity-80" />
        <Smoke intensity={0.4} layers={2} />
      </div>

      <div className="section-shell relative">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal direction="start">
            <SectionMark label="הסיפור שלנו" />
            <h2 id="story-heading" className="section-title">
              {BRAND.storyTitle}
            </h2>
            <p className="font-script text-brand-text mt-4 inline-block -rotate-2 text-4xl leading-none">
              {BRAND.slogan}
            </p>

            <p className="text-ash mt-7 max-w-lg text-lg leading-relaxed">
              ציפיתה היא מסעדת בשר על האש בדימונה. אש, גריל, לחם טרי וכריך שיוצא
              חם — זה כל הסיפור, וזה מספיק.
            </p>

            <ul className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {PILLARS.map((pillar, index) => (
                <Reveal as="li" key={pillar.title} delay={0.08 * index}>
                  <div className="card-surface h-full p-5">
                    <span
                      aria-hidden="true"
                      className="bg-brand/15 text-brand-text num flex h-9 w-9 items-center justify-center rounded-full text-sm font-black"
                    >
                      {index + 1}
                    </span>
                    <h3 className="text-bone mt-3 text-xl leading-tight">
                      {pillar.title}
                    </h3>
                    <p className="text-ash mt-1.5 text-[0.95rem] leading-relaxed">
                      {pillar.body}
                    </p>
                  </div>
                </Reveal>
              ))}
            </ul>

            <div className="mt-9">
              <ButtonLink href="/menu" size="lg" className="max-sm:w-full sm:min-w-52">
                להזמנה עכשיו
              </ButtonLink>
            </div>
          </Reveal>

          <Reveal direction="end" className="relative">
            <div className="ember-glow border-bone/10 relative aspect-[4/5] w-full overflow-hidden rounded-[2rem] border shadow-[0_40px_80px_-40px_rgba(0,0,0,0.95)] sm:aspect-[4/3] lg:aspect-[4/5]">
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

            <span className="glass-bar absolute bottom-5 start-5 flex items-center gap-2.5 rounded-full px-5 py-3">
              <span aria-hidden="true" className="bg-brand h-2.5 w-2.5 rounded-full shadow-[0_0_14px_rgba(245,30,50,0.95)]" />
              <span className="font-display text-bone text-xl leading-none">ישר מהגריל</span>
            </span>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
