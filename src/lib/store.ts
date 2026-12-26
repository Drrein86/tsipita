import "server-only";

import { randomUUID } from "node:crypto";
import { cache } from "react";

import {
  publicMenuFrom,
  readMenu,
  readReviews,
  readSettings,
  writeDish,
  writeMeal,
  writeOptionGroup,
  writePromotion,
  writeSettings,
  type SettingsPatch,
} from "@/lib/db/menu-repo";
import { getPrisma, isPreviewDemoMode } from "@/lib/prisma";
import { seedData } from "@/lib/seed";
import type {
  Category,
  Dish,
  Meal,
  MenuData,
  OptionGroup,
  Promotion,
  Review,
  SiteSettings,
  SpecialHour,
} from "@/lib/types";

/**
 * Menu, settings and reviews — read from and written to PostgreSQL. Reads are
 * memoised per request; orders live in `src/lib/orders`.
 */

/* ---------- Reads ---------- */

export const getMenu = cache(async (): Promise<MenuData> => {
  if (isPreviewDemoMode()) return seedData;
  return readMenu(getPrisma());
});

export const getPublicMenu = cache(async (): Promise<MenuData> => publicMenuFrom(await getMenu()));

export const getSettings = cache(async (): Promise<SiteSettings> => {
  if (isPreviewDemoMode()) {
    return {
      ...seedData.settings,
      announcement: "תצוגה מקדימה לבדיקה בלבד — הזמנות לא נשלחות למסעדה",
    };
  }
  return readSettings(getPrisma());
});

export async function getDish(id: string): Promise<Dish | null> {
  const menu = await getMenu();
  return menu.dishes.find((dish) => dish.id === id) ?? null;
}

export async function listReviews(): Promise<Review[]> {
  if (isPreviewDemoMode()) return seedData.reviews;
  return readReviews(getPrisma(), false);
}

export async function listPublishedReviews(): Promise<Review[]> {
  if (isPreviewDemoMode()) return seedData.reviews.filter((review) => review.isPublished);
  return readReviews(getPrisma(), true);
}

/* ---------- Writes ---------- */

export async function saveCategory(category: Category): Promise<void> {
  const data = { name: category.name, tagline: category.tagline, sortOrder: category.sortOrder };
  await getPrisma().category.upsert({
    where: { id: category.id },
    create: { id: category.id, ...data },
    update: data,
  });
}

/** Only an empty category can go; dishes must be moved or removed first. */
export async function deleteCategory(id: string): Promise<boolean> {
  const dishes = await getPrisma().dish.count({ where: { categoryId: id } });
  if (dishes > 0) return false;
  await getPrisma().category.delete({ where: { id } });
  return true;
}

export async function saveDish(dish: Dish): Promise<Dish> {
  await getPrisma().$transaction((tx) => writeDish(tx, dish));
  return dish;
}

export async function isSlugTaken(slug: string, exceptDishId?: string): Promise<boolean> {
  const found = await getPrisma().dish.findUnique({ where: { slug }, select: { id: true } });
  return Boolean(found && found.id !== exceptDishId);
}

/** Soft delete: the dish leaves the menu, past orders keep their snapshot. */
export async function archiveDish(id: string): Promise<void> {
  await getPrisma().$transaction([
    getPrisma().mealDish.deleteMany({ where: { dishId: id } }),
    getPrisma().dish.update({
      where: { id },
      data: { archivedAt: new Date(), slug: `archived-${id}-${Date.now()}` },
    }),
  ]);
}

export async function setDishAvailability(id: string, isAvailable: boolean): Promise<void> {
  await getPrisma().dish.update({ where: { id }, data: { isAvailable } });
}

export async function saveOptionGroup(group: OptionGroup): Promise<void> {
  await getPrisma().$transaction((tx) => writeOptionGroup(tx, group));
}

export async function deleteOptionGroup(id: string): Promise<void> {
  await getPrisma().optionGroup.delete({ where: { id } });
}

export async function saveMeal(meal: Meal): Promise<void> {
  await getPrisma().$transaction((tx) => writeMeal(tx, meal));
}

export async function deleteMeal(id: string): Promise<void> {
  await getPrisma().meal.delete({ where: { id } });
}

export async function savePromotion(promotion: Promotion): Promise<void> {
  await writePromotion(getPrisma(), promotion);
}

export async function deletePromotion(id: string): Promise<void> {
  await getPrisma().promotion.delete({ where: { id } });
}

export async function saveReview(input: Omit<Review, "id"> & { id?: string }): Promise<Review> {
  const data = {
    author: input.author,
    body: input.body,
    rating: input.rating,
    source: input.source,
    isPublished: input.isPublished,
  };
  const id = input.id ?? randomUUID();
  await getPrisma().review.upsert({ where: { id }, create: { id, ...data }, update: data });
  return { id, ...data };
}

export async function deleteReview(id: string): Promise<void> {
  await getPrisma().review.delete({ where: { id } });
}

export async function updateSettings(patch: SettingsPatch): Promise<void> {
  await getPrisma().$transaction((tx) => writeSettings(tx, patch));
}

export async function saveSpecialHour(item: Omit<SpecialHour, "id"> & { id?: string }): Promise<void> {
  const data = {
    date: new Date(item.date),
    label: item.label,
    isClosed: item.isClosed,
    opens: item.isClosed ? null : item.opens,
    closes: item.isClosed ? null : item.closes,
  };
  await getPrisma().specialHours.upsert({
    where: { date: data.date },
    create: data,
    update: data,
  });
}

export async function deleteSpecialHour(id: string): Promise<void> {
  await getPrisma().specialHours.delete({ where: { id } });
}
