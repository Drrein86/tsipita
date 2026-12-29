import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/brand";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";
import { CATEGORY_ROUTES, categoryPublicPath, dishPath } from "@/lib/seo-routes";
import { getMenu } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const menu = await getMenu();
  const available = menu.dishes.filter((dish) => dish.isAvailable && dish.variants.length > 0);
  const ids = new Set(available.map((dish) => dish.id));

  const categoryUrls = CATEGORY_ROUTES.filter((route) => route.dishIds.some((id) => ids.has(id))).map((route) => ({
    url: `${SITE_URL}${categoryPublicPath(route.slug)}`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const dishUrls = available.flatMap((dish) => {
    const path = dishPath(dish);
    if (!path) return [];
    return [{
      url: `${SITE_URL}${path}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
      ...(dish.imageUrl ? { images: [`${SITE_URL}${dish.imageUrl}`] } : {}),
    }];
  });

  const policyUrls = ["/privacy", "/accessibility", "/terms"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "yearly" as const,
    priority: 0.2,
  }));

  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1, images: [`${SITE_URL}/images/hero-burger.jpg`] },
    { url: `${SITE_URL}/menu`, changeFrequency: "weekly", priority: 0.9 },
    ...DIMONA_PAGES.map((page) => ({
      url: `${SITE_URL}${dimonaPath(page.slug)}`,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
    ...categoryUrls,
    ...dishUrls,
    ...policyUrls,
  ];
}
