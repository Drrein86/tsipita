/** Brand copy in one place so wording stays consistent across the site. */
export const BRAND = {
  name: "ציפיתה",
  slogan: "לטעם שלא ציפיתה",
  heroSubtitle: "ביס אחד. ואתה מבין את הסיפור.",
  storyTitle: "לא באנו להיות עוד מקום לאכול בו.",
  nameLatin: "Tsipita",
} as const;

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
  "https://www.tzipita.com";
