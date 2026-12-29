import type { Prisma, PrismaClient } from "@prisma/client";

import { splitBreadVariants } from "@/lib/bread-variants";
import { fromAgorot, toAgorot } from "@/lib/money";
import type {
  Category,
  DeliveryZone,
  Dish,
  DishBadge,
  Meal,
  MenuData,
  OpeningHour,
  OptionGroup,
  Promotion,
  Review,
  SiteSettings,
  SpecialHour,
} from "@/lib/types";

/**
 * Menu and settings persistence. Takes the client explicitly so the app, the
 * seed script and the integration tests all run the exact same queries.
 */
export type Db = PrismaClient | Prisma.TransactionClient;

const BADGES = new Set<DishBadge>(["bestseller", "new", "signature"]);

const OPTION_LABEL_FIXES: Record<string, string> = {
  "צמצורי": "צ'ימיצ'ורי",
  "צימיצורי": "צ'ימיצ'ורי",
  "צ׳ימיצ׳ורי": "צ'ימיצ'ורי",
  "צ'ימיצורי": "צ'ימיצ'ורי",
  "צימיצ'ורי": "צ'ימיצ'ורי",
};

function normaliseOptionLabel(label: string): string {
  return OPTION_LABEL_FIXES[label.trim()] ?? label;
}

/** Fix the misspelling anywhere it appears in DB text, at the source. */
export function fixMenuText(text: string): string {
  return text
    .replaceAll("צמצורי", "צ'ימיצ'ורי")
    .replaceAll("צ׳ימיצ׳ורי", "צ'ימיצ'ורי")
    .replaceAll("צימיצורי", "צ'ימיצ'ורי");
}


/* ------------------------------------------------------------- Reads --- */

const dishInclude = {
  variants: { orderBy: { sortOrder: "asc" } },
  optionGroups: { orderBy: { sortOrder: "asc" } },
} satisfies Prisma.DishInclude;

type DishRow = Prisma.DishGetPayload<{ include: typeof dishInclude }>;

function toDish(row: DishRow): Dish {
  return {
    id: row.id,
    slug: row.slug,
    name: fixMenuText(row.name),
    description: fixMenuText(row.description),
    categoryId: row.categoryId,
    variants: splitBreadVariants(
      row.variants.map((variant) => ({
        id: variant.id,
        label: variant.label,
        price: fromAgorot(variant.priceAgorot),
      })),
    ),
    optionGroupIds: row.optionGroups.map((link) => link.groupId),
    imageUrl: row.imageUrl,
    badges: row.badges.filter((badge): badge is DishBadge => BADGES.has(badge as DishBadge)),
    isAvailable: row.isAvailable,
    sortOrder: row.sortOrder,
  };
}

export async function readMenu(db: Db): Promise<MenuData> {
  const [categories, dishes, groups, meals, promotions] = await Promise.all([
    db.category.findMany({ orderBy: { sortOrder: "asc" } }),
    db.dish.findMany({
      where: { archivedAt: null },
      include: dishInclude,
    }),
    db.optionGroup.findMany({
      include: { options: { orderBy: { sortOrder: "asc" } } },
      orderBy: { name: "asc" },
    }),
    db.meal.findMany({
      include: {
        optionGroups: { orderBy: { sortOrder: "asc" } },
        dishes: true,
      },
      orderBy: { name: "asc" },
    }),
    db.promotion.findMany({ orderBy: { createdAt: "asc" } }),
  ]);

  const categoryRank = new Map(categories.map((category, index) => [category.id, index]));
  const sortedDishes = dishes
    .map(toDish)
    .sort((a, b) => {
      const rank = (categoryRank.get(a.categoryId) ?? 99) - (categoryRank.get(b.categoryId) ?? 99);
      return rank !== 0 ? rank : a.sortOrder - b.sortOrder;
    });

  return {
    categories: categories.map(
      (category): Category => ({
        id: category.id,
        name: category.name,
        tagline: category.tagline,
        sortOrder: category.sortOrder,
      }),
    ),
    dishes: sortedDishes,
    optionGroups: groups.map(
      (group): OptionGroup => ({
        id: group.id,
        name: group.name,
        description: group.description,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        options: group.options.map((option) => ({
          id: option.id,
          label: normaliseOptionLabel(option.label),
          price: fromAgorot(option.priceAgorot),
          included: option.included,
          maxQuantity: option.maxQuantity,
          isAvailable: option.isAvailable,
          referenceDishId: option.referenceDishId,
        })),
      }),
    ),
    meals: meals.map(
      (meal): Meal => ({
        id: meal.id,
        name: meal.name,
        description: meal.description,
        price: fromAgorot(meal.priceAgorot),
        imageUrl: meal.imageUrl,
        optionGroupIds: meal.optionGroups.map((link) => link.groupId),
        dishIds: meal.dishes.map((link) => link.dishId),
        isActive: meal.isActive,
      }),
    ),
    promotions: promotions.map(
      (promotion): Promotion => ({
        id: promotion.id,
        title: promotion.title,
        description: promotion.description,
        percentOff: promotion.percentOff,
        isActive: promotion.isActive,
      }),
    ),
  };
}

/**
 * What a guest may see. Sold-out dishes stay listed (marked unavailable) so
 * the menu doesn't silently shrink; the pricing engine refuses to sell them.
 */
export function publicMenuFrom(menu: MenuData): MenuData {
  const dishes = menu.dishes.filter((dish) => dish.variants.length > 0);
  const orderableIds = new Set(dishes.filter((dish) => dish.isAvailable).map((dish) => dish.id));

  return {
    categories: menu.categories.filter((category) =>
      dishes.some((dish) => dish.categoryId === category.id),
    ),
    dishes,
    // The live DB still carries the Excel spelling "צמצורי" in both the
    // salads group (included) and the sauces group, so orders read
    // "עם: צמצורי, צמצורי". Normalise the spelling and keep only the
    // first group that offers each option.
    optionGroups: (() => {
      // An included option (salad) always wins over a same-named extra
      // (sauce), whatever order the groups come back in.
      const includedLabels = new Set(
        menu.optionGroups.flatMap((group) =>
          group.options
            .filter((option) => option.isAvailable && option.included)
            .map((option) => normaliseOptionLabel(option.label)),
        ),
      );
      const seen = new Set<string>();
      return menu.optionGroups.map((group) => ({
        ...group,
        options: group.options
          .filter((option) => option.isAvailable)
          .map((option) => ({ ...option, label: normaliseOptionLabel(option.label) }))
          .filter((option) => {
            if (!option.included && includedLabels.has(option.label)) return false;
            const key = `${option.label}|${option.included}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          }),
      }));
    })(),
    meals: menu.meals
      .filter((meal) => meal.isActive)
      .map((meal) => ({ ...meal, dishIds: meal.dishIds.filter((id) => orderableIds.has(id)) }))
      .filter((meal) => meal.dishIds.length > 0),
    promotions: menu.promotions.filter((promotion) => promotion.isActive),
  };
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export async function readSettings(db: Db): Promise<SiteSettings> {
  const yesterday = new Date(Date.now() - 36 * 60 * 60 * 1000);
  const [row, hours, special, zones] = await Promise.all([
    db.businessSettings.findUnique({ where: { id: 1 } }),
    db.openingHour.findMany({ orderBy: { day: "asc" } }),
    db.specialHours.findMany({
      where: { date: { gte: new Date(isoDate(yesterday)) } },
      orderBy: { date: "asc" },
      take: 60,
    }),
    db.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { city: "asc" }] }),
  ]);

  const openingHours: OpeningHour[] = Array.from({ length: 7 }, (_, day) => {
    const found = hours.find((hour) => hour.day === day);
    return { day, opens: found?.opens ?? null, closes: found?.closes ?? null };
  });

  return {
    businessName: row?.businessName ?? "ציפיתה",
    phone: row?.phone ?? null,
    whatsapp: row?.whatsapp ?? null,
    publicEmail: row?.publicEmail ?? null,
    street: row?.street ?? null,
    city: row?.city ?? null,
    mapsUrl: row?.mapsUrl ?? null,
    wazeUrl: row?.wazeUrl ?? null,
    instagramUrl: row?.instagramUrl ?? null,
    tiktokUrl: row?.tiktokUrl ?? null,
    openingHours,
    specialHours: special.map(
      (item): SpecialHour => ({
        id: item.id,
        date: isoDate(item.date),
        label: item.label,
        isClosed: item.isClosed,
        opens: item.opens,
        closes: item.closes,
      }),
    ),
    pickupEnabled: row?.pickupEnabled ?? true,
    deliveryEnabled: row?.deliveryEnabled ?? false,
    deliveryZones: zones.map(
      (zone): DeliveryZone => ({
        id: zone.id,
        city: zone.city,
        fee: fromAgorot(zone.feeAgorot),
        minOrder: fromAgorot(zone.minOrderAgorot),
        isActive: zone.isActive,
      }),
    ),
    deliveryNote: row?.deliveryNote ?? null,
    minOrder: fromAgorot(row?.minOrderAgorot ?? 0),
    announcement: row?.announcement ?? null,
    // No settings row means the database was never seeded: refuse orders.
    acceptingOrders: row?.acceptingOrders ?? false,
    closedMessage: row?.closedMessage ?? null,
    prepTimeMinutes: row?.prepTimeMinutes ?? null,
    cashEnabled: row?.cashEnabled ?? true,
    onlinePaymentEnabled: row?.onlinePaymentEnabled ?? false,
  };
}

export async function readReviews(db: Db, publishedOnly: boolean): Promise<Review[]> {
  const rows = await db.review.findMany({
    where: publishedOnly ? { isPublished: true } : undefined,
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => ({
    id: row.id,
    author: row.author,
    body: row.body,
    rating: row.rating,
    source: row.source,
    isPublished: row.isPublished,
  }));
}

/* ------------------------------------------------------------ Writes --- */

export async function writeCategory(db: Db, category: Category): Promise<void> {
  await db.category.upsert({
    where: { id: category.id },
    create: category,
    update: { name: category.name, tagline: category.tagline, sortOrder: category.sortOrder },
  });
}

/** Replaces the dish with exactly this definition. Callers wrap it in a transaction. */
export async function writeDish(db: Db, dish: Dish): Promise<void> {
  const data = {
    slug: dish.slug,
    name: dish.name,
    description: dish.description,
    categoryId: dish.categoryId,
    imageUrl: dish.imageUrl,
    badges: dish.badges,
    isAvailable: dish.isAvailable,
    sortOrder: dish.sortOrder,
  };
  await db.dish.upsert({
    where: { id: dish.id },
    create: { id: dish.id, ...data },
    update: { ...data, archivedAt: null },
  });
  await db.dishVariant.deleteMany({ where: { dishId: dish.id } });
  await db.dishVariant.createMany({
    data: dish.variants.map((variant, index) => ({
      dishId: dish.id,
      id: variant.id,
      label: variant.label,
      priceAgorot: toAgorot(variant.price),
      sortOrder: index,
    })),
  });
  await db.dishOptionGroup.deleteMany({ where: { dishId: dish.id } });
  if (dish.optionGroupIds.length > 0) {
    await db.dishOptionGroup.createMany({
      data: dish.optionGroupIds.map((groupId, index) => ({
        dishId: dish.id,
        groupId,
        sortOrder: index,
      })),
    });
  }
}

export async function writeOptionGroup(db: Db, group: OptionGroup): Promise<void> {
  const data = {
    name: group.name,
    description: group.description,
    minSelect: group.minSelect,
    maxSelect: group.maxSelect,
  };
  await db.optionGroup.upsert({
    where: { id: group.id },
    create: { id: group.id, ...data },
    update: data,
  });
  await db.optionItem.deleteMany({ where: { groupId: group.id } });
  await db.optionItem.createMany({
    data: group.options.map((option, index) => ({
      groupId: group.id,
      id: option.id,
      label: normaliseOptionLabel(option.label),
      priceAgorot: toAgorot(option.price),
      included: option.included,
      maxQuantity: option.maxQuantity,
      isAvailable: option.isAvailable,
      referenceDishId: option.referenceDishId,
      sortOrder: index,
    })),
  });
}

export async function writeMeal(db: Db, meal: Meal): Promise<void> {
  const data = {
    name: meal.name,
    description: meal.description,
    priceAgorot: toAgorot(meal.price),
    imageUrl: meal.imageUrl,
    isActive: meal.isActive,
  };
  await db.meal.upsert({
    where: { id: meal.id },
    create: { id: meal.id, ...data },
    update: data,
  });
  await db.mealOptionGroup.deleteMany({ where: { mealId: meal.id } });
  await db.mealOptionGroup.createMany({
    data: meal.optionGroupIds.map((groupId, index) => ({ mealId: meal.id, groupId, sortOrder: index })),
  });
  await db.mealDish.deleteMany({ where: { mealId: meal.id } });
  if (meal.dishIds.length > 0) {
    const existing = await db.dish.findMany({
      where: { id: { in: meal.dishIds } },
      select: { id: true },
    });
    await db.mealDish.createMany({
      data: existing.map((dish) => ({ mealId: meal.id, dishId: dish.id })),
    });
  }
}

export async function writePromotion(db: Db, promotion: Promotion): Promise<void> {
  const data = {
    title: promotion.title,
    description: promotion.description,
    percentOff: promotion.percentOff,
    isActive: promotion.isActive,
  };
  await db.promotion.upsert({
    where: { id: promotion.id },
    create: { id: promotion.id, ...data },
    update: data,
  });
}

export type SettingsPatch = Partial<
  Omit<SiteSettings, "openingHours" | "deliveryZones" | "specialHours">
> & {
  openingHours?: OpeningHour[];
  deliveryZones?: DeliveryZone[];
};

const SETTINGS_FIELDS = [
  "businessName",
  "phone",
  "whatsapp",
  "publicEmail",
  "street",
  "city",
  "mapsUrl",
  "wazeUrl",
  "instagramUrl",
  "tiktokUrl",
  "announcement",
  "acceptingOrders",
  "closedMessage",
  "pickupEnabled",
  "deliveryEnabled",
  "deliveryNote",
  "prepTimeMinutes",
  "cashEnabled",
  "onlinePaymentEnabled",
] as const;

export async function writeSettings(db: Db, patch: SettingsPatch): Promise<void> {
  const { openingHours, deliveryZones, minOrder } = patch;
  // Whitelisted copy: older payloads may carry fields the table doesn't have.
  const data: Record<string, unknown> = {};
  for (const field of SETTINGS_FIELDS) {
    if (patch[field] !== undefined) data[field] = patch[field];
  }
  if (minOrder !== undefined) data.minOrderAgorot = toAgorot(minOrder);

  await db.businessSettings.upsert({
    where: { id: 1 },
    create: { id: 1, ...(data as Prisma.BusinessSettingsCreateInput) },
    update: data as Prisma.BusinessSettingsUpdateInput,
  });

  if (openingHours) {
    for (const hour of openingHours) {
      await db.openingHour.upsert({
        where: { day: hour.day },
        create: hour,
        update: { opens: hour.opens, closes: hour.closes },
      });
    }
  }

  if (deliveryZones) {
    await db.deliveryZone.deleteMany({
      where: { id: { notIn: deliveryZones.map((zone) => zone.id) } },
    });
    for (const [index, zone] of deliveryZones.entries()) {
      const values = {
        city: zone.city,
        feeAgorot: toAgorot(zone.fee),
        minOrderAgorot: toAgorot(zone.minOrder),
        isActive: zone.isActive,
        sortOrder: index,
      };
      await db.deliveryZone.upsert({
        where: { id: zone.id },
        create: { id: zone.id, ...values },
        update: values,
      });
    }
  }
}
