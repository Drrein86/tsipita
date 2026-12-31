import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogPage } from "@/components/seo/catalog-page";
import { BRAND } from "@/lib/brand";
import { categoryCopy, dishCopyFor } from "@/lib/seo-copy";
import { categoryPublicPath, dishPath, matchSeoSlug, type SeoMatch } from "@/lib/seo-routes";
import { getPublicMenu, getSettings } from "@/lib/store";
import type { Dish } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadPage(slug: string) {
  const [menu, settings] = await Promise.all([getPublicMenu(), getSettings()]);

  let match: SeoMatch | null = matchSeoSlug(slug);
  if (!match) {
    // A main dish added in the admin, under the slug saved for it.
    const dish = menu.dishes.find((item) => item.slug === slug && dishPath(item) === `/menu/${slug}`);
    if (dish) match = { kind: "dish", dishId: dish.id, slug };
  }
  if (!match) return null;

  // Indexable only while something on the page can actually be ordered:
  // an unavailable dish or an empty category stays reachable for guests
  // (and out of the sitemap) but is noindex, consistently for both kinds.
  if (match.kind === "dish") {
    const dishId = match.dishId;
    const dish = menu.dishes.find((item) => item.id === dishId);
    if (!dish) return null;
    return {
      match,
      menu,
      settings,
      image: dish.imageUrl,
      copy: dishCopyFor(dish),
      path: `/menu/${match.slug}`,
      indexable: dish.isAvailable && dish.variants.length > 0,
    };
  }

  const dishes = match.dishIds
    .map((id) => menu.dishes.find((item) => item.id === id))
    .filter((dish): dish is Dish => Boolean(dish));
  const copy = categoryCopy(match.slug);
  if (!copy) return null;
  return {
    match,
    menu,
    settings,
    image: dishes.find((dish) => dish.imageUrl)?.imageUrl ?? null,
    copy,
    path: categoryPublicPath(match.slug),
    indexable: dishes.some((dish) => dish.isAvailable && dish.variants.length > 0),
  };
}


/** Short descriptions get the real delivery/hours facts appended. */
function withDeliveryFacts(description: string): string {
  return description.length >= 130
    ? description
    : `${description} משלוחים בדימונה ₪20, מינימום ₪50. פתוח עד 02:00, שבת סגור.`;
}

export async function generateMetadata({ params }: PageProps<"/menu/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await loadPage(slug);
  if (!loaded) return { robots: { index: false, follow: false } };

  const { copy, path } = loaded;
  const image = loaded.image ?? "/images/hero-burger.jpg";

  return {
    title: { absolute: copy.title },
    description: withDeliveryFacts(copy.description),
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "he_IL",
      siteName: BRAND.name,
      title: copy.title,
      description: withDeliveryFacts(copy.description),
      url: path,
      images: [{ url: image, alt: copy.h1 }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: withDeliveryFacts(copy.description),
      images: [image],
    },
    robots: { index: loaded.indexable, follow: true },
  };
}

export default async function SeoMenuPage({ params }: PageProps<"/menu/[slug]">) {
  const { slug } = await params;
  const loaded = await loadPage(slug);
  if (!loaded) notFound();

  return <CatalogPage match={loaded.match} menu={loaded.menu} settings={loaded.settings} />;
}
