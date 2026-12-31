import type { Metadata } from "next";

import { MealsSection } from "@/components/menu/meals-section";
import { MenuSection } from "@/components/menu/menu-section";
import { CategoryNav } from "@/components/seo/category-nav";
import { JsonLd } from "@/components/seo/json-ld";
import { PromoStrip } from "@/components/sections/promo-strip";
import { Smoke } from "@/components/ui/smoke";
import { SITE_URL } from "@/lib/brand";
import { dishFromPrice, hasPriceRange } from "@/lib/pricing";
import { absoluteImageUrl, categoryLinksFor } from "@/lib/seo-routes";
import { getPublicMenu } from "@/lib/store";

export const metadata: Metadata = {
  title: { absolute: "תפריט ציפיתה דימונה | המבורגר, בשרים, פרגית וקבב" },
  description:
    "התפריט של ציפיתה — אוכל בדימונה כמו שצריך: המבורגר, פרגית, קבב, שניצל, סביח, אסאדו ואנטריקוט בפיתה, בגט, פרנה או גבטה, עם סלטים, רטבים, תוספות ושתייה. מחירים מעודכנים והזמנה מהאתר.",
  alternates: { canonical: "/menu" },
  openGraph: {
    title: "תפריט ציפיתה דימונה | המבורגר, בשרים, פרגית וקבב",
    description:
      "התפריט המלא של ציפיתה בדימונה: המבורגר, כריכים, בשר על האש, עוף, תוספות ושתייה.",
    url: "/menu",
    images: [{ url: "/images/hero-burger.jpg", alt: "המבורגר על האש של ציפיתה" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "התפריט של ציפיתה",
    description: "המבורגר, כריכים, בשר על האש, תוספות ושתייה.",
    images: ["/images/hero-burger.jpg"],
  },
};

function availability(isAvailable: boolean): string {
  return isAvailable ? "https://schema.org/InStock" : "https://schema.org/SoldOut";
}

export default async function MenuPage() {
  const menu = await getPublicMenu();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Menu",
          name: "התפריט של ציפיתה",
          url: `${SITE_URL}/menu`,
          hasMenuSection: menu.categories.map((category) => ({
            "@type": "MenuSection",
            name: category.name,
            hasMenuItem: menu.dishes
              .filter((dish) => dish.categoryId === category.id)
              .map((dish) => ({
                "@type": "MenuItem",
                name: dish.name,
                ...(dish.description ? { description: dish.description } : {}),
                ...(absoluteImageUrl(dish.imageUrl) ? { image: absoluteImageUrl(dish.imageUrl) } : {}),
                offers: hasPriceRange(dish.variants)
                  ? {
                      "@type": "AggregateOffer",
                      priceCurrency: "ILS",
                      lowPrice: dishFromPrice(dish.variants),
                      highPrice: Math.max(...dish.variants.map((variant) => variant.price)),
                      availability: availability(dish.isAvailable),
                    }
                  : {
                      "@type": "Offer",
                      priceCurrency: "ILS",
                      price: dishFromPrice(dish.variants),
                      availability: availability(dish.isAvailable),
                    },
              })),
          })),
        }}
      />
      <div className="bg-grain relative isolate overflow-hidden pt-12 pb-4 sm:pt-16">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(70%_100%_at_50%_0%,rgba(245,30,50,0.18),transparent_70%)]"
        />
        <Smoke className="-z-10" intensity={0.35} layers={2} />
        <div className="section-shell relative">
          <h1 className="eyebrow">תפריט ציפיתה דימונה — המבורגר, בשרים כשרים ומשלוחים</h1>
          <h2 className="display-title mt-4 text-[clamp(3rem,11vw,5.25rem)]">
            התפריט{" "}
            <span className="bg-[linear-gradient(100deg,#ff4657,#f51e32_55%,#cda96e_120%)] bg-clip-text text-transparent">
              המלא
            </span>
          </h2>
          <p className="section-lead mt-4 max-w-xl">
            כל המנות במקום אחד עם מחירים: המבורגר מהגריל,
            פרגית, קבב, שניצל וסביח — בוחרים לחם, מוסיפים סלטים ורטבים,
            והסל מתעדכן מיד.
          </p>
          <ul aria-label="פרטי התפריט" className="mt-6 flex flex-wrap gap-2">
            <li className="chip !min-h-10 !py-2 text-sm">
              <span className="num text-gold font-black">{menu.dishes.length}</span> מנות
            </li>
            <li className="chip !min-h-10 !py-2 text-sm">
              <span className="num text-gold font-black">{categoryLinksFor(menu.categories.map((category) => category.id)).length}</span> קטגוריות
            </li>
            <li className="chip !min-h-10 !py-2 text-sm">כשר</li>
          </ul>
        </div>
      </div>

      <PromoStrip promotions={menu.promotions} />

      <MenuSection
        menu={menu}
        heading="התפריט המלא"
        id="menu"
        showAllCategories
        showHeading={false}
        searchable
      />

      <CategoryNav />
      <MealsSection />
    </>
  );
}
