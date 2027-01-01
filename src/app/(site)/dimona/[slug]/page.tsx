import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DishImage } from "@/components/menu/dish-image";
import { JsonLd } from "@/components/seo/json-ld";
import { OrderDishButton } from "@/components/seo/order-dish-button";
import { ButtonLink } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { BRAND, SITE_URL } from "@/lib/brand";
import { DIMONA_PAGES, dimonaPage, dimonaPath } from "@/lib/dimona-pages";
import { dishFromPrice, hasPriceRange } from "@/lib/pricing";
import { dishPublicPath } from "@/lib/seo-routes";
import { getMenu, getSettings } from "@/lib/store";
import { publishedSeoOverride } from "@/lib/growth/seo-overrides";
import { toInternationalPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Only the 14 known Dimona pages exist; anything else is a real 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return DIMONA_PAGES.map((page) => ({ slug: page.slug }));
}


/** Short descriptions get the real delivery/hours facts appended. */
function withDeliveryFacts(description: string): string {
  return description.length >= 130
    ? description
    : `${description} משלוחים בדימונה ₪20, מינימום ₪50. פתוח עד 02:00, שבת סגור.`;
}

export async function generateMetadata({ params }: PageProps<"/dimona/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const page = dimonaPage(slug);
  if (!page) return { robots: { index: false, follow: false } };
  const path = dimonaPath(page.slug);
  const override = await publishedSeoOverride(path);
  const title = override?.title ?? page.title;
  const description = override?.description ?? withDeliveryFacts(page.description);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "he_IL",
      siteName: BRAND.name,
      title,
      description,
      url: path,
      images: [{ url: "/images/hero-burger.jpg", alt: page.h1 }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/images/hero-burger.jpg"] },
    robots: { index: true, follow: true },
  };
}

export default async function DimonaPageRoute({ params }: PageProps<"/dimona/[slug]">) {
  const { slug } = await params;
  const page = dimonaPage(slug);
  if (!page) notFound();

  const [menu, settings, override] = await Promise.all([getMenu(), getSettings(), publishedSeoOverride(dimonaPath(page.slug))]);
  const dishes = page.dishIds
    .map((id) => menu.dishes.find((dish) => dish.id === id && dish.isAvailable && dish.variants.length > 0))
    .filter((dish) => dish !== undefined);
  // Every other Dimona page stays linked from here (no slice); pages the
  // owner picked in the SEO editor simply come first.
  const picked = new Set(
    (override?.internalLinks ?? "").split(",").map((x) => x.trim()).filter(Boolean),
  );
  const related = DIMONA_PAGES.filter((other) => other.slug !== page.slug).sort(
    (a, b) =>
      Number(picked.has(dimonaPath(b.slug))) - Number(picked.has(dimonaPath(a.slug))),
  );
  const path = dimonaPath(page.slug);

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}${path}#webpage`,
        url: `${SITE_URL}${path}`,
        name: override?.title ?? page.title,
        description: override?.description ?? withDeliveryFacts(page.description),
        inLanguage: "he",
        about: { "@id": `${SITE_URL}/#restaurant` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: BRAND.name, item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "דימונה", item: `${SITE_URL}/dimona/restaurants` },
          { "@type": "ListItem", position: 3, name: override?.h1 ?? page.h1, item: `${SITE_URL}${path}` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          ...page.faq,
          ...(override?.faqQ && override?.faqA ? [{ q: override.faqQ, a: override.faqA }] : []),
        ].map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
      ...(dishes.length > 0
        ? [
            {
              "@type": "ItemList",
              name: override?.h1 ?? page.h1,
              itemListElement: dishes.map((dish, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "MenuItem",
                  name: dish.name,
                  ...(dish.description ? { description: dish.description } : {}),
                  ...(dishPublicPath(dish.id) ? { url: `${SITE_URL}${dishPublicPath(dish.id)}` } : {}),
                  offers: {
                    "@type": "Offer",
                    priceCurrency: "ILS",
                    price: dishFromPrice(dish.variants),
                    availability: "https://schema.org/InStock",
                  },
                },
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <JsonLd data={schema} />
      <nav aria-label="פירורי לחם" className="text-ash mb-6 text-sm">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link href="/" className="hover:text-bone">{BRAND.name}</Link></li>
          <li aria-hidden="true">/</li>
          <li><Link href="/dimona/restaurants" className="hover:text-bone">דימונה</Link></li>
          <li aria-hidden="true">/</li>
          <li className="text-bone">{page.h1}</li>
        </ol>
      </nav>

      <h1 className="display-title text-4xl sm:text-6xl">{override?.h1 ?? page.h1}</h1>
      <p className="text-ash mt-4 max-w-3xl text-lg">{override?.intro ?? page.intro}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <ButtonLink href="/menu">לתפריט ולהזמנה</ButtonLink>
        {settings.phone ? (
          <ButtonLink href={`tel:${toInternationalPhone(settings.phone)}`} variant="outline">
            {settings.phone}
          </ButtonLink>
        ) : null}
      </div>

      {dishes.length > 0 ? (
        <section className="mt-12">
          <h2 className="display-title text-3xl sm:text-4xl">מה מזמינים</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {dishes.map((dish) => (
              <li key={dish.id} className="card-surface flex gap-4 p-4">
                {dish.imageUrl ? (
                  <DishImage src={dish.imageUrl} alt={dish.name} sizes="96px" className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <h3 className="text-bone text-xl font-bold">
                    {dishPublicPath(dish.id) ? (
                      <Link href={dishPublicPath(dish.id)!} className="hover:underline">{dish.name}</Link>
                    ) : (
                      dish.name
                    )}
                  </h3>
                  {dish.description ? <p className="text-ash mt-1 text-sm">{dish.description}</p> : null}
                  <p className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-brand-text font-bold">
                      {hasPriceRange(dish.variants) ? "החל מ־" : ""}
                      <Price amount={dishFromPrice(dish.variants)} />
                    </span>
                    <OrderDishButton dishId={dish.id} size="sm" />
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {page.sections.map((section) => (
        <section key={section.heading} className="mt-12">
          <h2 className="display-title text-3xl sm:text-4xl">{section.heading}</h2>
          <p className="text-ash mt-3 max-w-3xl text-lg">{section.body}</p>
        </section>
      ))}

      <section className="mt-12">
        <h2 className="display-title text-3xl sm:text-4xl">שאלות נפוצות</h2>
        <dl className="mt-5 space-y-5">
          {[...page.faq, ...(override?.faqQ && override?.faqA ? [{ q: override.faqQ, a: override.faqA }] : [])].map((item) => (
            <div key={item.q}>
              <dt className="text-bone text-lg font-bold">{item.q}</dt>
              <dd className="text-ash mt-1">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="display-title text-3xl sm:text-4xl">עוד בדימונה</h2>
        <ul className="mt-5 flex flex-wrap gap-2">
          {related.map((other) => (
            <li key={other.slug}>
              <Link
                href={dimonaPath(other.slug)}
                className="border-bone/15 bg-bone/[0.04] hover:text-bone text-ash inline-block rounded-full border px-4 py-2 text-sm font-semibold"
              >
                {other.h1}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
