import Link from "next/link";

import { ArrowIcon } from "@/components/ui/icons";

import { CATEGORY_ROUTES, categoryPublicPath } from "@/lib/seo-routes";

/** Links into the public category pages. Rendered as HTML, without waiting for client JS. */
export function CategoryNav() {
  return (
    <section className="relative py-14 sm:py-16" aria-labelledby="category-nav-heading">
      <div className="section-shell">
        <p className="eyebrow">קטגוריות</p>
        <h2 id="category-nav-heading" className="section-title mt-3">
          מה מזמינים
        </h2>
        <p className="section-lead mt-4 max-w-2xl">
          המבורגר, כריכים, בשר על האש, עוף, תוספות ושתייה קרה. ציפיתה יושבת במרכז
          המסחרי בדימונה, והמחירים בעמודים הם המחירים מהתפריט.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_ROUTES.map((route) => (
            <li key={route.slug}>
              <Link
                href={categoryPublicPath(route.slug)}
                className="card-surface group hover:border-brand/50 text-bone flex min-h-16 items-center justify-between gap-3 !rounded-2xl px-5 text-lg font-bold transition-[border-color,transform] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0"
              >
                {route.label}
                <span className="bg-brand-dark/15 text-brand-text group-hover:bg-brand-dark group-hover:text-bone flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors">
                  <ArrowIcon className="h-5 w-5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
