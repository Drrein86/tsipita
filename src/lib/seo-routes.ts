import { SITE_URL } from "@/lib/brand";

/** Public menu URLs. Slugs are stable and do not overlap between dishes and categories. */

/**
 * Absolute URL for a stored image, for sitemap/schema/OG output. Stored
 * values are site-relative (`/images/...`) or already absolute (Cloudinary /
 * Vercel Blob); blindly prefixing SITE_URL would corrupt the absolute ones.
 */
export function absoluteImageUrl(imageUrl: string | null | undefined): string | null {
  const value = imageUrl?.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return `https:${value}`;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
}

export const DISH_ROUTES = [
  { id: "hamburger", slug: "burger" },
  { id: "sabich", slug: "sabich" },
  { id: "schnitzel", slug: "schnitzel" },
  { id: "pargiyot", slug: "pargit" },
  { id: "kebab", slug: "kebab" },
  { id: "merguez", slug: "merguez" },
  { id: "asado", slug: "asado" },
  { id: "entrecote", slug: "entrecote" },
  { id: "crispy-chicken", slug: "crispy-chicken" },
  { id: "arayes", slug: "arais" },
] as const;

export const CATEGORY_ROUTES = [
  {
    slug: "burgers",
    label: "המבורגרים",
    dishIds: ["hamburger"],
  },
  {
    slug: "sandwiches",
    label: "כריכים",
    dishIds: ["sabich", "schnitzel", "pargiyot", "kebab", "merguez", "asado", "entrecote"],
  },
  {
    slug: "grilled-meat",
    label: "בשר על האש",
    dishIds: ["kebab", "merguez", "asado", "entrecote", "arayes"],
  },
  {
    slug: "chicken",
    label: "עוף",
    dishIds: ["schnitzel", "pargiyot", "crispy-chicken"],
  },
  {
    slug: "side-dishes",
    label: "תוספות",
    dishIds: ["crispy-fries", "crispy-wings", "fried-cauliflower", "mashed-balls", "onion-rings"],
  },
  {
    slug: "drinks",
    label: "שתייה",
    dishIds: ["can-cola", "can-zero", "can-fanta", "can-sprite", "bottle-cola", "bottle-zero", "nestea", "water", "soda"],
  },
] as const;

/** The category a dish page links back to. A dish can also appear in other categories. */
export const PRIMARY_CATEGORY: Record<string, string> = {
  sabich: "sandwiches",
  schnitzel: "sandwiches",
  pargiyot: "chicken",
  kebab: "grilled-meat",
  merguez: "grilled-meat",
  asado: "sandwiches",
  entrecote: "grilled-meat",
  "crispy-chicken": "chicken",
  arayes: "grilled-meat",
};

const dishBySlug = new Map<string, string>(DISH_ROUTES.map((route) => [route.slug, route.id]));
const dishById = new Map<string, string>(DISH_ROUTES.map((route) => [route.id, route.slug]));
const categoryBySlug = new Map<string, (typeof CATEGORY_ROUTES)[number]>(
  CATEGORY_ROUTES.map((route) => [route.slug, route]),
);

export function dishPublicPath(dishId: string): string | null {
  const slug = dishById.get(dishId);
  return slug ? `/menu/${slug}` : null;
}

/** Category whose new dishes get their own page from the slug saved in the admin. */
const PAGE_CATEGORY = "mains";

/**
 * The page of a dish, if it has one: the fixed launch URLs first, then any
 * main dish added later under its own slug. Sides and drinks stay on the
 * category pages, so the site doesn't fill up with near-empty pages.
 */
export function dishPath(dish: { id: string; slug: string | null; categoryId: string }): string | null {
  const fixed = dishPublicPath(dish.id);
  if (fixed) return fixed;
  return dish.categoryId === PAGE_CATEGORY && dish.slug ? `/menu/${dish.slug}` : null;
}

export function isPageCategory(categoryId: string): boolean {
  return categoryId === PAGE_CATEGORY;
}

/** Slugs a dish may not take, because a fixed page already lives there. */
export function isReservedSlug(slug: string, dishId?: string): boolean {
  if (categoryBySlug.has(slug)) return true;
  const owner = dishBySlug.get(slug);
  return owner !== undefined && owner !== dishId;
}

export function categoryPublicPath(slug: string): string {
  // The burgers category holds a single dish; its public page is the dish
  // page itself, so the two URLs never compete for "המבורגר בדימונה".
  if (slug === "burgers") return "/menu/burger";
  return `/menu/${slug}`;
}

/** Store category ids that have their own public page. */
const STORE_CATEGORY_SLUG: Record<string, string> = {
  sides: "side-dishes",
  drinks: "drinks",
};

export function storeCategoryPath(categoryId: string): string | null {
  const slug = STORE_CATEGORY_SLUG[categoryId];
  return slug ? categoryPublicPath(slug) : null;
}

/** Category pages that belong with the dishes currently on screen. */
export function categoryLinksFor(categoryIds: readonly string[]) {
  const ids = new Set(categoryIds);
  return CATEGORY_ROUTES.filter((route) => {
    if (route.slug === "side-dishes") return ids.has("sides");
    if (route.slug === "drinks") return ids.has("drinks");
    return ids.has("mains");
  });
}

export type SeoMatch =
  | { kind: "dish"; dishId: string; slug: string }
  | { kind: "category"; slug: string; dishIds: readonly string[]; label: string };

export function matchSeoSlug(slug: string): SeoMatch | null {
  const dishId = dishBySlug.get(slug);
  if (dishId) return { kind: "dish", dishId, slug };
  const category = categoryBySlug.get(slug);
  if (!category) return null;
  return {
    kind: "category",
    slug: category.slug,
    dishIds: category.dishIds,
    label: category.label,
  };
}

export function allSeoSlugs(): string[] {
  return [...DISH_ROUTES.map((route) => route.slug), ...CATEGORY_ROUTES.map((route) => route.slug)];
}
