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
import { CATEGORY_MAINS } from "@/lib/seed";
import { dishFromPrice, isDeliveryAvailable } from "@/lib/pricing";
import { getPublicMenu, getSettings, listPublishedReviews } from "@/lib/store";

export const metadata: Metadata = {
  title: { absolute: "ציפיתה | מסעדות בדימונה — בשרים, המבורגר ואוכל כשר" },
  description:
    "מחפשים אוכל בדימונה? ציפיתה היא מסעדה כשרה במרכז המסחרי מול בנק הפועלים: המבורגר, בשרים על האש, פרגית, קבב, שניצל וסביח. משלוחים והזמנה מהאתר, פתוח 11:00–02:00. 08-6373323.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ציפיתה | מסעדות בדימונה — בשרים, המבורגר ואוכל כשר",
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
      <link rel="preload" as="image" href="/images/hero-burger.png" type="image/png" fetchPriority="high" />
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
      <LocationSection settings={settings} />
    </>
  );
}
