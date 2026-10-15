import Link from "next/link";

import { CATEGORY_ROUTES, categoryPublicPath } from "@/lib/seo-routes";

/** Links into the public category pages. Rendered as HTML, without waiting for client JS. */
export function CategoryNav() {
  return (
    <section className="bg-coal px-5 py-14 sm:px-6 lg:px-8" aria-labelledby="category-nav-heading">
      <div className="mx-auto max-w-7xl">
        <h2 id="category-nav-heading" className="font-rough text-bone text-4xl leading-none">
          מה מזמינים
        </h2>
        <p className="text-ash mt-4 max-w-2xl text-lg leading-relaxed">
          המבורגר, כריכים, בשר על האש, עוף, תוספות ושתייה קרה. ציפיתה יושבת במרכז
          המסחרי בדימונה, והמחירים בעמודים הם המחירים מהתפריט.
        </p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORY_ROUTES.map((route) => (
            <li key={route.slug}>
              <Link
                href={categoryPublicPath(route.slug)}
                className="border-bone/15 text-bone hover:border-brand hover:text-brand flex h-14 items-center rounded-full border px-5 font-bold transition-colors"
              >
                {route.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
