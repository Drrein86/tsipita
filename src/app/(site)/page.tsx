import type { Metadata } from "next";

import { Hero } from "@/components/hero/hero";
import { ExtrasSection } from "@/components/menu/extras-section";
import { MealsSection } from "@/components/menu/meals-section";
import { MenuSection } from "@/components/menu/menu-section";
import { CategoryNav } from "@/components/seo/category-nav";
import {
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
  title: { absolute: "ציפיתה דימונה | מסעדת בשרים, המבורגרים וכריכים" },
  description:
    "מסעדת בשרים בדימונה — המבורגר, כריכים ובשר על האש בציפיתה, במרכז המסחרי. מזמינים מהתפריט לאיסוף עצמי.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ציפיתה דימונה | מסעדת בשרים, המבורגרים וכריכים",
    description:
      "מחפשים המבורגר או כריך בשרי בדימונה? הכירו את ציפיתה — בשר, לחם טרי ומנות שאפשר להתאים בדיוק לטעם שלכם.",
    url: "/",
    images: [
      {
        url: "/images/hero-burger.jpg",
        width: 1024,
        height: 935,
        alt: "המבורגר על האש של ציפיתה",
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
