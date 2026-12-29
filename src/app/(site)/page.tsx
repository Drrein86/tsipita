import type { Metadata } from "next";

import { Hero } from "@/components/hero/hero";
import { ExtrasSection } from "@/components/menu/extras-section";
import { MealsSection } from "@/components/menu/meals-section";
import { MenuSection } from "@/components/menu/menu-section";
import { CategoryNav } from "@/components/seo/category-nav";
import {
  DimonaFoodSection,
  FeaturedDishes,
  HowToOrder,
  TrustBand,
} from "@/components/sections/home-sections";
import { LocationSection } from "@/components/sections/location-section";
import { PromoStrip } from "@/components/sections/promo-strip";
import { SocialSection } from "@/components/sections/social-section";
import { StorySection } from "@/components/sections/story-section";
import { ButtonLink } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { JsonLd } from "@/components/seo/json-ld";
import { CATEGORY_MAINS } from "@/lib/seed";
import { dishFromPrice, isDeliveryAvailable } from "@/lib/pricing";
import { getPublicMenu, getSettings, listPublishedReviews } from "@/lib/store";

export const metadata: Metadata = {
  title: { absolute: "ציפיתה דימונה | מסעדת בשרים, המבורגרים ומשלוחים" },
  description:
    "מחפשים מסעדה בדימונה? ציפיתה מציעה המבורגרים, אסאדו, אנטריקוט, שניצל ובשרים על האש. הזמינו אוכל ומשלוחים בדימונה.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ציפיתה דימונה | מסעדת בשרים, המבורגרים ומשלוחים",
    description:
      "מחפשים המבורגר בדימונה או בשרים על האש? ציפיתה במרכז המסחרי — מסעדה כשרה עם משלוחים, פתוחה עד 02:00 בלילה.",
    url: "/",
    images: [
      {
        url: "/images/hero-burger.jpg",
        width: 1024,
        height: 935,
        alt: "המבורגר בדימונה — ההמבורגר של ציפיתה",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} דימונה`,
    description: BRAND.slogan,
    images: ["/images/hero-burger.jpg"],
  },
};


const HOME_FAQS = [
  {
    q: "איפה ציפיתה נמצאת בדימונה?",
    a: "במרכז המסחרי בדימונה, מול בנק הפועלים. טלפון להזמנות: 08-6373323.",
  },
  {
    q: "האם יש משלוחי אוכל בדימונה?",
    a: "כן. משלוח בדימונה עולה ₪20 ומינימום ההזמנה למשלוח הוא ₪50. אפשר להזמין מהאתר או בטלפון, ואפשר גם איסוף עצמי.",
  },
  {
    q: "מה שעות הפתיחה של ציפיתה?",
    a: "ראשון עד חמישי 11:00–02:00, שישי 11:00–16:00, שבת סגור ומוצאי שבת 19:00–02:00.",
  },
  {
    q: "האם ציפיתה כשרה?",
    a: "כן, ציפיתה היא מסעדה כשרה בדימונה.",
  },
  {
    q: "אפשר איסוף עצמי מציפיתה?",
    a: "כן. מזמינים מהאתר או בטלפון 08-6373323 ואוספים מהמרכז המסחרי בדימונה, מול בנק הפועלים, בלי דמי משלוח ובלי מינימום הזמנה.",
  },
  {
    q: "מה אפשר להזמין בציפיתה?",
    a: "המבורגרים, אסאדו, אנטריקוט, שניצל, פרגית, קבב, מרגז וסביח בפיתה, בגט, פרנה או גבטה, עם סלטים, רטבים, תוספות ושתייה.",
  },
];

export default async function HomePage() {
  const [menu, settings, reviews] = await Promise.all([
    getPublicMenu(),
    getSettings(),
    listPublishedReviews(),
  ]);

  const mainCategories = menu.categories.filter(
    (category) => category.id === CATEGORY_MAINS,
  );
  const extraCategories = menu.categories.filter(
    (category) => category.id !== CATEGORY_MAINS,
  );

  const featured =
    menu.dishes.find((dish) => dish.id === "hamburger") ?? menu.dishes[0];

  return (
    <>
      <Hero
        dishId={featured?.id ?? ""}
        dishName={featured?.name}
        dishPrice={featured ? dishFromPrice(featured.variants) : undefined}
      />
      <PromoStrip promotions={menu.promotions} />
      <FeaturedDishes dishes={menu.dishes} />
      <HowToOrder deliveryAvailable={isDeliveryAvailable(settings)} />

      <MenuSection
        menu={{ ...menu, categories: mainCategories }}
        heading="המנות שלנו"
        subheading="בשר על האש, לחם טרי וסלטים. בוחרים את הלחם, מוסיפים מה שרוצים ויוצאים לדרך."
        showAllCategories
      />

      <div className="flex justify-center pb-4">
        <ButtonLink href="/menu" size="lg" className="max-sm:w-[calc(100%-2.5rem)] sm:min-w-64">
          לתפריט המלא
        </ButtonLink>
      </div>

      <CategoryNav />
      <DimonaFoodSection />
      <MealsSection />
      <ExtrasSection categories={extraCategories} dishes={menu.dishes} />
      <StorySection />
      <TrustBand
        address={
          [settings.street, settings.city].filter(Boolean).join(", ") || null
        }
      />
      <SocialSection reviews={reviews} settings={settings} />
      <section aria-labelledby="home-faq-heading" className="section-shell py-14 sm:py-20">
        <h2 id="home-faq-heading" className="section-title">שאלות נפוצות על ציפיתה דימונה</h2>
        <dl className="mt-6 grid max-w-4xl gap-5 sm:grid-cols-2">
          {HOME_FAQS.map((faq) => (
            <div key={faq.q}>
              <dt className="text-bone font-bold">{faq.q}</dt>
              <dd className="text-ash mt-1 leading-relaxed">{faq.a}</dd>
            </div>
          ))}
        </dl>
      </section>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: HOME_FAQS.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        }}
      />
      <LocationSection settings={settings} />
    </>
  );
}
