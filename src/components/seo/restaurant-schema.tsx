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
const PAGE_DESCRIPTIONS: [RegExp, string][] = [
  [/^\/$/, "ציפיתה במרכז המסחרי בדימונה, מול בנק הפועלים: כריכי גריל, המבורגר, שניצל וסביח בלחם טרי, כשר, לאיסוף או במשלוח."],
  [/^\/menu$/, "התפריט של ציפיתה בדימונה: המבורגר, פרגית, קבב, שניצל, אסאדו ואנטריקוט בפיתה, בגט, פרנה או גבטה, עם מחירים והזמנה מהאתר."],
  [/^\/menu\//, "מנה מהגריל של ציפיתה במרכז המסחרי בדימונה, כשר, עם סלטים ורטבים לבחירה, לאיסוף עצמי או במשלוח בדימונה."],
  [/^\/dimona\//, "מסעדה כשרה במרכז המסחרי בדימונה, מול בנק הפועלים, פתוחה עד 02:00 בלילה עם משלוחי אוכל בדימונה והזמנה אונליין."],
  [/^\/(privacy|terms|accessibility)$/, "ציפיתה דימונה — מסעדת בשרים כשרה במרכז המסחרי, מול בנק הפועלים. טלפון להזמנות: 08-6373323."],
];

function descriptionFor(pathname: string): string {
  return (
    PAGE_DESCRIPTIONS.find(([pattern]) => pattern.test(pathname))?.[1] ??
    "ציפיתה דימונה — המבורגר ובשרים על האש במרכז המסחרי, כשר, לאכול במקום, לקחת או להזמין במשלוח."
  );
}

export function RestaurantSchema({
  settings,
  pathname = "/",
  priceRange,
}: {
  settings: SiteSettings;
  pathname?: string;
  /** Computed from the live menu by the caller; omitted when unknown. */
  priceRange?: string;
}) {
  const restaurantId = `${SITE_URL}/#restaurant`;
  const restaurant: Record<string, unknown> = {
    "@type": ["Restaurant", "FoodEstablishment", "LocalBusiness"],
    "@id": restaurantId,
    name: settings.businessName || "ציפיתה דימונה",
    alternateName: BRAND.name,
    slogan: BRAND.slogan,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` },
    image: [
      `${SITE_URL}/images/hero-burger.jpg`,
      `${SITE_URL}/images/hero-sandwich.jpg`,
    ],
    description: descriptionFor(pathname),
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
    ...(priceRange ? { priceRange } : {}),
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

  // Overnight shifts (e.g. Motzei Shabbat Saturday 19:00-02:00) keep
  // closes < opens: schema.org defines that as closing the next day, which
  // is how Google reads it. Do not split into two calendar days.
  const openingHours = settings.openingHours
    .filter((hour) => hour.opens && hour.closes)
    .map((hour) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${SCHEMA_DAYS[hour.day]}`,
      opens: hour.opens,
      closes: hour.closes,
    }));
  if (openingHours.length > 0) restaurant.openingHoursSpecification = openingHours;

  const sameAs = [BRAND.facebookUrl, settings.instagramUrl, settings.tiktokUrl].filter(Boolean);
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
