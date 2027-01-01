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
      className="surface-stone bg-grain relative scroll-mt-24 overflow-hidden py-16 sm:py-24"
    >
      <div className="section-shell relative">
        <Reveal>
          <p className="eyebrow">בואו לבקר</p>
          <h2 id="location-heading" className="section-title mt-3">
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
          <div className="mt-10 grid gap-5 lg:grid-cols-2 lg:gap-6">
            <Reveal direction="start" className="space-y-5">
              {address ? (
                <div className="card-surface flex gap-4 p-6">
                  <span className="bg-brand/15 text-brand-text flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                    <PinIcon className="h-6 w-6" />
                  </span>
                  <div>
                    <h3 className="text-bone text-xl leading-tight">הכתובת</h3>
                    <p className="text-ash mt-1 text-lg">{address}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {settings.wazeUrl ? (
                        <a
                          href={settings.wazeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="chip"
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
                          className="chip"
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
                <div className="card-surface flex gap-4 p-6">
                  <span className="bg-brand/15 text-brand-text flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
                    <PhoneIcon className="h-6 w-6" />
                  </span>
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
                <div className="card-surface h-full p-6">
                  <div className="mb-4 flex items-center gap-3">
                    <span className="bg-brand/15 text-brand-text flex h-12 w-12 items-center justify-center rounded-2xl">
                      <ClockIcon className="h-6 w-6" />
                    </span>
                    <h3 className="text-bone text-xl leading-tight">
                      שעות פעילות
                    </h3>
                  </div>
                  <dl className="divide-bone/10 divide-y">
                    {settings.openingHours.map((hour) => (
                      <div
                        key={hour.day}
                        className="flex min-h-11 items-center justify-between py-2"
                      >
                        <dt className="text-ash">
                          {hour.day === 6 && hour.opens
                            ? "מוצאי שבת"
                            : `יום ${HEBREW_DAYS[hour.day]}`}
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
