import { ClockIcon, PhoneIcon, PinIcon, WazeIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import { HEBREW_DAYS, toInternationalPhone } from "@/lib/utils";
import type { SiteSettings } from "@/lib/types";

function formatRange(opens: string | null, closes: string | null) {
  if (!opens || !closes) return "סגור";
  return `${opens} - ${closes}`;
}

/**
 * Address, phone and hours are rendered only when they exist in settings.
 * Nothing here falls back to a made-up value.
 */
export function LocationSection({ settings }: { settings: SiteSettings }) {
  const address = [settings.street, settings.city]
    .filter(Boolean)
    .join(", ");
  const hasHours = settings.openingHours.some((hour) => hour.opens && hour.closes);
  const detailsMissing = !address && !settings.phone && !hasHours;

  return (
    <section
      id="location"
      aria-labelledby="location-heading"
      className="surface-stone bg-grain relative scroll-mt-24 overflow-hidden py-20 sm:py-28"
    >
      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-brand mb-2 text-[0.72rem] font-black tracking-[0.3em] uppercase">
            Visit
          </p>
          <h2
            id="location-heading"
            className="text-bone text-[clamp(2rem,6vw,3.25rem)] leading-none"
          >
            {hasHours ? "מתי ואיפה" : "איפה"}
          </h2>
        </Reveal>

        {detailsMissing ? (
          <Reveal delay={0.1}>
            <p className="text-ash mt-6 max-w-xl text-lg leading-relaxed">
              פרטי הכתובת, הטלפון ושעות הפעילות יוצגו כאן מיד לאחר הזנתם במערכת
              הניהול. לא הצגנו פרטים שלא אומתו.
            </p>
          </Reveal>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-2 lg:gap-14">
            <Reveal direction="start" className="space-y-7">
              {address ? (
                <div className="flex gap-4">
                  <PinIcon className="text-brand mt-0.5 h-6 w-6 shrink-0" />
                  <div>
                    <h3 className="text-bone text-xl leading-tight">הכתובת</h3>
                    <p className="text-ash mt-1 text-lg">{address}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {settings.wazeUrl ? (
                        <a
                          href={settings.wazeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-bone/20 text-bone hover:border-brand hover:bg-brand/10 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors"
                        >
                          <WazeIcon className="h-4 w-4" />
                          ניווט ב-Waze
                        </a>
                      ) : null}
                      {settings.mapsUrl ? (
                        <a
                          href={settings.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="border-bone/20 text-bone hover:border-brand hover:bg-brand/10 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-colors"
                        >
                          <PinIcon className="h-4 w-4" />
                          Google Maps
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {settings.phone ? (
                <div className="flex gap-4">
                  <PhoneIcon className="text-brand mt-0.5 h-6 w-6 shrink-0" />
                  <div>
                    <h3 className="text-bone text-xl leading-tight">טלפון</h3>
                    <a
                      href={`tel:${toInternationalPhone(settings.phone)}`}
                      className="text-ash hover:text-bone num mt-1 block text-lg transition-colors"
                    >
                      {settings.phone}
                    </a>
                  </div>
                </div>
              ) : null}
            </Reveal>

            {hasHours ? (
              <Reveal direction="end">
                <div className="border-bone/10 bg-coal/60 rounded-[var(--radius-card)] border p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <ClockIcon className="text-brand h-6 w-6" />
                    <h3 className="text-bone text-xl leading-tight">
                      שעות פעילות
                    </h3>
                  </div>
                  <dl className="divide-bone/10 divide-y">
                    {settings.openingHours.map((hour) => (
                      <div
                        key={hour.day}
                        className="flex items-center justify-between py-2.5"
                      >
                        <dt className="text-ash">
                          יום {HEBREW_DAYS[hour.day]}
                        </dt>
                        <dd
                          className={
                            hour.opens && hour.closes
                              ? "text-bone num font-semibold"
                              : "text-ash/60"
                          }
                        >
                          {formatRange(hour.opens, hour.closes)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Reveal>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
