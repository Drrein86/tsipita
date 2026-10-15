import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CatalogPage } from "@/components/seo/catalog-page";
import { BRAND } from "@/lib/brand";
import { categoryCopy, dishCopy } from "@/lib/seo-copy";
import { categoryPublicPath, matchSeoSlug } from "@/lib/seo-routes";
import { getMenu, getSettings } from "@/lib/store";
import type { Dish } from "@/lib/types";

export const dynamic = "force-dynamic";

async function loadPage(slug: string) {
  const match = matchSeoSlug(slug);
  if (!match) return null;
  const [menu, settings] = await Promise.all([getMenu(), getSettings()]);

  if (match.kind === "dish") {
    const dish = menu.dishes.find((item) => item.id === match.dishId);
    if (!dish || !dishCopy(match.dishId)) return null;
    return { match, menu, settings, image: dish.imageUrl };
  }

  const dishes = match.dishIds
    .map((id) => menu.dishes.find((item) => item.id === id))
    .filter((dish): dish is Dish => Boolean(dish));
  if (!categoryCopy(match.slug) || dishes.length === 0) return null;
  return { match, menu, settings, image: dishes.find((dish) => dish.imageUrl)?.imageUrl ?? null };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!matchSeoSlug(slug)) return { robots: { index: false, follow: false } };
  const loaded = await loadPage(slug);
  if (!loaded) return { robots: { index: false, follow: false } };

  const copy =
    loaded.match.kind === "dish"
      ? dishCopy(loaded.match.dishId)
      : categoryCopy(loaded.match.slug);
  if (!copy) return {};

  const path =
    loaded.match.kind === "dish"
      ? `/menu/${loaded.match.slug}`
      : categoryPublicPath(loaded.match.slug);
  const image = loaded.image ?? "/images/hero-burger.jpg";

  return {
    title: { absolute: copy.title },
    description: copy.description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "he_IL",
      siteName: BRAND.name,
      title: copy.title,
      description: copy.description,
      url: path,
      images: [{ url: image, alt: copy.h1 }],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      images: [image],
    },
    robots: { index: true, follow: true },
  };
}

export default async function SeoMenuPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!matchSeoSlug(slug)) notFound();
  const loaded = await loadPage(slug);
  if (!loaded) notFound();

  return <CatalogPage match={loaded.match} menu={loaded.menu} settings={loaded.settings} />;
}
