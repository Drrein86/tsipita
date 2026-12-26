import Link from "next/link";

import { Logo } from "@/components/layout/logo";
import { InstagramIcon, PhoneIcon, TiktokIcon } from "@/components/ui/icons";
import { BRAND } from "@/lib/brand";
import { hoursConfigured } from "@/lib/hours";
import { CATEGORY_ROUTES, categoryPublicPath } from "@/lib/seo-routes";
import { HEBREW_DAYS, toInternationalPhone } from "@/lib/utils";
import type { SiteSettings } from "@/lib/types";

const LEGAL_LINKS = [
  { href: "/privacy", label: "מדיניות פרטיות" },
  { href: "/accessibility", label: "הצהרת נגישות" },
  { href: "/terms", label: "תנאי הזמנה" },
] as const;

const FOOTER_LINKS = [
  { href: "/menu", label: "התפריט" },
  ...CATEGORY_ROUTES.map((route) => ({
    href: categoryPublicPath(route.slug),
    label: route.label,
  })),
  { href: "/#story", label: "הסיפור שלנו" },
  { href: "/#location", label: "מיקום" },
] as const;

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const address = [settings.street, settings.city].filter(Boolean).join(", ");

  return (
    <footer className="border-bone/10 bg-coal border-t">
      <div className="mx-auto max-w-7xl px-5 pt-12 pb-28 sm:px-6 sm:pb-12 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo withSlogan />
            <p className="text-ash mt-4 max-w-sm leading-relaxed">
              {BRAND.heroSubtitle}
            </p>
          </div>

          <nav aria-label="ניווט תחתון">
            <h2 className="text-bone mb-3 text-sm font-bold tracking-[0.2em] uppercase">
              ניווט
            </h2>
            <ul>
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-ash hover:text-bone inline-block py-2 transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-bone mb-3 text-sm font-bold tracking-[0.2em] uppercase">
              יצירת קשר
            </h2>
            <ul className="space-y-1">
              {settings.phone ? (
                <li>
                  <a
                    href={`tel:${toInternationalPhone(settings.phone)}`}
                    className="text-ash hover:text-bone num inline-flex items-center gap-2 py-2 transition-colors"
                  >
                    <PhoneIcon className="h-4 w-4" />
                    {settings.phone}
                  </a>
                </li>
              ) : null}
              {address ? <li className="text-ash">{address}</li> : null}
              {settings.publicEmail ? (
                <li>
                  <a
                    href={`mailto:${settings.publicEmail}`}
                    className="text-ash hover:text-bone inline-block py-2 transition-colors"
                    dir="ltr"
                  >
                    {settings.publicEmail}
                  </a>
                </li>
              ) : null}
              {!settings.phone && !address ? (
                <li className="text-ash/60 text-[0.88rem]">
                  פרטי הקשר יתפרסמו לאחר אימותם.
                </li>
              ) : null}
            </ul>

            {hoursConfigured(settings) ? (
              <div className="mt-5">
                <h2 className="text-bone mb-2 text-sm font-bold tracking-[0.2em] uppercase">שעות פתיחה</h2>
                <dl className="text-ash space-y-0.5 text-[0.88rem]">
                  {settings.openingHours.map((hour) => (
                    <div key={hour.day} className="flex justify-between gap-4">
                      <dt>{HEBREW_DAYS[hour.day]}</dt>
                      <dd className="num">{hour.opens && hour.closes ? `${hour.opens}–${hour.closes}` : "סגור"}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {settings.instagramUrl || settings.tiktokUrl ? (
              <div className="mt-4 flex gap-2">
                {settings.instagramUrl ? (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="border-bone/15 text-ash hover:border-brand hover:text-bone flex h-10 w-10 items-center justify-center rounded-full border transition-colors"
                  >
                    <InstagramIcon className="h-5 w-5" />
                  </a>
                ) : null}
                {settings.tiktokUrl ? (
                  <a
                    href={settings.tiktokUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="TikTok"
                    className="border-bone/15 text-ash hover:border-brand hover:text-bone flex h-10 w-10 items-center justify-center rounded-full border transition-colors"
                  >
                    <TiktokIcon className="h-5 w-5" />
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rule-ember my-8" />

        <div className="text-ash/60 flex flex-col gap-2 text-[0.8rem] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <span className="num">{new Date().getFullYear()}</span>{" "}
            {settings.businessName}. כל הזכויות שמורות.
          </p>
          <nav aria-label="מידע משפטי" className="flex flex-wrap gap-x-5">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-ash inline-block py-3 transition-colors">
                {link.label}
              </Link>
            ))}
            <Link href="/admin" className="hover:text-ash inline-block py-3 transition-colors">
              כניסת מנהל
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
