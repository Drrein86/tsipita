import Link from "next/link";

import { Logo } from "@/components/layout/logo";
import { ButtonLink } from "@/components/ui/button";
import {
  ClockIcon,
  InstagramIcon,
  PhoneIcon,
  PinIcon,
  TiktokIcon,
} from "@/components/ui/icons";
import { BRAND } from "@/lib/brand";
import { hoursConfigured } from "@/lib/hours";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";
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
  ...DIMONA_PAGES.map((page) => ({
    href: dimonaPath(page.slug),
    label: page.h1.split(" — ")[0],
  })),
  { href: "/#story", label: "הסיפור שלנו" },
  { href: "/#location", label: "מיקום" },
] as const;

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const address = [settings.street, settings.city].filter(Boolean).join(", ");

  return (
    <footer className="relative overflow-hidden border-t border-bone/10 bg-[linear-gradient(180deg,#141110,#0a0908_55%)]">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(245,30,50,0.6),rgba(205,169,110,0.5),transparent)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 start-1/2 h-64 w-[42rem] max-w-none -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(245,30,50,0.14),transparent_70%)] rtl:translate-x-1/2"
      />
      <div className="section-shell relative pt-14 pb-28 sm:pb-12">
        <div className="card-surface mb-12 flex flex-col items-start justify-between gap-5 p-6 sm:p-8 lg:flex-row lg:items-center">
          <div>
            <p className="eyebrow">ציפיתה דימונה · כשר</p>
            <p className="font-display text-bone mt-2 text-3xl leading-tight sm:text-4xl">
              רעבים? {BRAND.slogan}
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <ButtonLink href="/menu" size="lg" className="sm:min-w-48">
              להזמנה עכשיו
            </ButtonLink>
            {settings.phone ? (
              <a
                href={`tel:${toInternationalPhone(settings.phone)}`}
                className="chip !min-h-14 justify-center !px-6 text-base"
              >
                <PhoneIcon className="text-brand-text h-5 w-5" />
                <span className="num">{settings.phone}</span>
              </a>
            ) : null}
          </div>
        </div>

        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Logo withSlogan />
            <p className="text-ash mt-4 max-w-sm leading-relaxed">
              {BRAND.heroSubtitle} כריכים בלחם טרי, מנות מהגריל ושתייה קרה,
              לאכול במקום, לקחת או להזמין הביתה —
              {address || "המרכז המסחרי, מול בנק הפועלים, דימונה"}.
            </p>
          </div>

          <nav aria-label="ניווט תחתון">
            <h2 className="eyebrow mb-4">ניווט</h2>
            <ul>
              {FOOTER_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-ash hover:text-bone flex min-h-11 items-center font-semibold transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="eyebrow mb-4">יצירת קשר</h2>
            <ul className="space-y-1">
              {settings.phone ? (
                <li>
                  <a
                    href={`tel:${toInternationalPhone(settings.phone)}`}
                    className="text-ash hover:text-bone inline-flex min-h-11 items-center gap-2.5 font-semibold transition-colors"
                  >
                    <span className="bg-brand/15 text-brand-text flex h-9 w-9 items-center justify-center rounded-full">
                      <PhoneIcon className="h-4 w-4" />
                    </span>
                    <span className="num">{settings.phone}</span>
                  </a>
                </li>
              ) : null}
              {address ? (
                <li className="text-ash flex min-h-11 items-center gap-2.5 font-semibold">
                  <span className="bg-brand/15 text-brand-text flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                    <PinIcon className="h-4 w-4" />
                  </span>
                  {address}
                </li>
              ) : null}
              {settings.publicEmail ? (
                <li>
                  <a
                    href={`mailto:${settings.publicEmail}`}
                    className="text-ash hover:text-bone flex min-h-11 items-center font-semibold transition-colors"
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
              <div className="card-surface mt-5 !rounded-3xl p-4">
                <h2 className="text-bone mb-2 flex items-center gap-2 font-bold">
                  <ClockIcon className="text-brand-text h-5 w-5" />
                  שעות פתיחה
                </h2>
                <dl className="text-ash space-y-0.5 text-[0.9rem]">
                  {settings.openingHours.map((hour) => (
                    <div key={hour.day} className="flex min-h-8 items-center justify-between gap-4">
                      <dt>{hour.day === 6 && hour.opens ? "מוצאי שבת" : HEBREW_DAYS[hour.day]}</dt>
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
                    className="icon-circle"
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
                    className="icon-circle"
                  >
                    <TiktokIcon className="h-5 w-5" />
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="rule-ember my-8" />

        <div className="text-ash/80 flex flex-col gap-2 text-[0.85rem] sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <span className="num">{new Date().getFullYear()}</span>{" "}
            {settings.businessName}. כל הזכויות שמורות.
          </p>
          <nav aria-label="מידע משפטי" className="flex flex-wrap gap-x-5">
            {LEGAL_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-bone inline-flex min-h-11 items-center transition-colors">
                {link.label}
              </Link>
            ))}
            <Link href="/admin" className="hover:text-bone inline-flex min-h-11 items-center transition-colors">
              כניסת מנהל
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
