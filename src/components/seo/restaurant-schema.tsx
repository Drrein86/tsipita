import { jsonForScript } from "@/components/seo/json-ld";
import { BRAND, SITE_URL } from "@/lib/brand";
import type { SiteSettings } from "@/lib/types";

const SCHEMA_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Schema.org Restaurant and WebSite markup. Address, phone and hours are
 * emitted only when they are present in settings.
 */
export function RestaurantSchema({ settings }: { settings: SiteSettings }) {
  const restaurantId = `${SITE_URL}/#restaurant`;
  const restaurant: Record<string, unknown> = {
    "@type": ["Restaurant", "FoodEstablishment", "LocalBusiness"],
    "@id": restaurantId,
    name: settings.businessName || "ציפיתה דימונה",
    alternateName: BRAND.name,
    slogan: BRAND.slogan,
    url: SITE_URL,
    image: [
      `${SITE_URL}/images/hero-burger.jpg`,
      `${SITE_URL}/images/hero-sandwich.jpg`,
    ],
    description:
      "מסעדה כשרה בדימונה במרכז המסחרי, מול בנק הפועלים: המבורגר, בשרים על האש, פרגית, קבב, שניצל וסביח, עם משלוחי אוכל בדימונה.",
    servesCuisine: ["Middle Eastern", "Grill", "Street Food", "Kosher"],
    keywords:
      "מסעדות בדימונה, אוכל בדימונה, בשרים בדימונה, המבורגר בדימונה, מסעדה כשרה בדימונה, משלוחי אוכל בדימונה",
    hasMenu: {
      "@type": "Menu",
      "@id": `${SITE_URL}/menu#menu`,
      name: "התפריט של ציפיתה דימונה",
      url: `${SITE_URL}/menu`,
      inLanguage: "he-IL",
    },
    priceRange: "₪",
    acceptsReservations: false,
    currenciesAccepted: "ILS",
  };

  if (settings.phone) {
    restaurant.telephone = settings.phone;
    restaurant.contactPoint = {
      "@type": "ContactPoint",
      telephone: settings.phone,
      contactType: "ordering",
      areaServed: "IL",
      availableLanguage: ["he"],
    };
  }
  restaurant.areaServed = { "@type": "City", name: settings.city || "דימונה" };
  if (settings.mapsUrl) restaurant.hasMap = settings.mapsUrl;
  const payment = [
    settings.cashEnabled ? "Cash" : null,
    settings.onlinePaymentEnabled ? "Credit Card" : null,
  ].filter(Boolean);
  if (payment.length > 0) restaurant.paymentAccepted = payment.join(", ");

  if (settings.street || settings.city) {
    restaurant.address = {
      "@type": "PostalAddress",
      addressCountry: "IL",
      ...(settings.street ? { streetAddress: settings.street } : {}),
      ...(settings.city ? { addressLocality: settings.city } : {}),
    };
  }

  const openingHours = settings.openingHours
    .filter((hour) => hour.opens && hour.closes)
    .map((hour) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${SCHEMA_DAYS[hour.day]}`,
      opens: hour.opens,
      closes: hour.closes,
    }));
  if (openingHours.length > 0) restaurant.openingHoursSpecification = openingHours;

  const sameAs = [settings.instagramUrl, settings.tiktokUrl].filter(Boolean);
  if (sameAs.length > 0) restaurant.sameAs = sameAs;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      restaurant,
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: settings.businessName || BRAND.name,
        url: SITE_URL,
        inLanguage: "he-IL",
        publisher: { "@id": restaurantId },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonForScript(schema) }}
    />
  );
}
