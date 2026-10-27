import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/brand";
import { CATEGORY_ROUTES, categoryPublicPath, dishPath } from "@/lib/seo-routes";
import { getMenu } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const menu = await getMenu();
  const ids = new Set(menu.dishes.map((dish) => dish.id));
  const lastModified = new Date();

  const categoryUrls = CATEGORY_ROUTES.filter((route) =>
    route.dishIds.some((id) => ids.has(id)),
  ).map((route) => ({
    url: `${SITE_URL}${categoryPublicPath(route.slug)}`,
    lastModified,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const dishUrls = menu.dishes
    .map((dish) => dishPath(dish))
    .filter((path): path is string => path !== null)
    .map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }));

  const policyUrls = ["/privacy", "/accessibility", "/terms"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: "yearly" as const,
    priority: 0.2,
  }));

  return [
    {
      url: `${SITE_URL}/`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/menu`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...categoryUrls,
    ...dishUrls,
    ...policyUrls,
  ];
}
