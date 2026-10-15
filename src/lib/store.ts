import "server-only";

import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { SCHEMA_VERSION, seedDatabase } from "./seed";
import type {
  CartLine,
  Database,
  Dish,
  Meal,
  MenuData,
  OptionGroup,
  Order,
  OrderStatus,
  Promotion,
  Review,
  SiteSettings,
} from "./types";

/**
 * Persistence lives in a single JSON document on disk. It is intentionally the
 * only storage adapter that is wired up, so every feature in the app runs
 * without external services. `prisma/schema.prisma` mirrors this shape for the
 * PostgreSQL migration — see README for the switch-over steps.
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");

/** Serialises concurrent writes so two admin saves can't clobber each other. */
let writeQueue: Promise<unknown> = Promise.resolve();

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/* ---------- Migration from the v1 file (addon groups, single address field) ---------- */

type LegacyAddonGroup = {
  id: string;
  name: string;
  multiple: boolean;
  addons: { id: string; label: string; price: number }[];
};

type LegacyDish = Dish & { addonGroupIds?: string[] };

type LegacyLine = Partial<CartLine> & {
  addons?: { id: string; label: string; price: number }[];
};

type LegacyOrder = Omit<Order, "address" | "lines"> & {
  address: Order["address"] | string | null;
  lines: LegacyLine[];
};

type RawDatabase = Partial<Omit<Database, "dishes" | "orders">> & {
  addonGroups?: LegacyAddonGroup[];
  dishes?: LegacyDish[];
  orders?: LegacyOrder[];
};

function migrateGroups(raw: RawDatabase, base: Database): OptionGroup[] {
  const groups: OptionGroup[] =
    raw.optionGroups ??
    (raw.addonGroups ?? []).map((group) => ({
      id: group.id,
      name: group.name,
      description: null,
      minSelect: 0,
      maxSelect: group.multiple ? null : 1,
      options: group.addons.map((addon) => ({
        id: addon.id,
        label: addon.label,
        price: addon.price,
        included: false,
        maxQuantity: 1,
        isAvailable: true,
        referenceDishId: null,
      })),
    }));

  for (const seeded of base.optionGroups) {
    if (!groups.some((group) => group.id === seeded.id)) groups.push(seeded);
  }
  return groups;
}

function migrateDishes(raw: RawDatabase, base: Database): Dish[] {
  if (!raw.dishes) return base.dishes;
  return raw.dishes.map(({ addonGroupIds, ...dish }) => {
    const seeded = base.dishes.find((item) => item.id === dish.id);
    const own = dish.optionGroupIds ?? addonGroupIds ?? [];
    return {
      ...dish,
      optionGroupIds: seeded
        ? [...new Set([...seeded.optionGroupIds, ...own])]
        : own,
      imageUrl: dish.imageUrl ?? seeded?.imageUrl ?? null,
    };
  });
}

function migrateLine(line: LegacyLine): CartLine {
  const options =
    line.options ??
    (line.addons ?? []).map((addon) => ({
      groupId: "legacy",
      groupName: "תוספות",
      optionId: addon.id,
      label: addon.label,
      quantity: 1,
      included: false,
      single: false,
      charge: addon.price,
    }));
  const variantPrice = line.variantPrice ?? 0;
  return {
    key: line.key ?? randomUUID(),
    dishId: line.dishId ?? "",
    dishName: line.dishName ?? "",
    imageUrl: line.imageUrl ?? null,
    variantId: line.variantId ?? "",
    variantLabel: line.variantLabel ?? "",
    variantPrice,
    options,
    removals: line.removals ?? [],
    meal: line.meal ?? null,
    note: line.note ?? null,
    quantity: line.quantity ?? 1,
    unitPrice:
      line.unitPrice ??
      variantPrice + options.reduce((sum, option) => sum + option.charge, 0),
  };
}

function migrateOrder(order: LegacyOrder): Order {
  return {
    ...order,
    address:
      typeof order.address === "string"
        ? {
            city: "",
            street: order.address,
            houseNumber: "",
            apartment: null,
            courierNote: null,
          }
        : (order.address ?? null),
    lines: order.lines.map(migrateLine),
  };
}

/** Fills in anything a previously written file is missing after a schema change. */
function normalise(raw: RawDatabase | null): Database {
  const base = clone(seedDatabase);
  if (!raw) return base;

  // v1 had a single flat delivery fee; fees now live on delivery zones.
  const settings = {
    ...base.settings,
    ...(raw.settings ?? {}),
  } as SiteSettings & { deliveryFee?: number };
  delete settings.deliveryFee;

  return {
    schemaVersion: SCHEMA_VERSION,
    categories: raw.categories?.length ? raw.categories : base.categories,
    optionGroups: migrateGroups(raw, base),
    meals: raw.meals ?? base.meals,
    dishes: migrateDishes(raw, base),
    promotions: raw.promotions ?? base.promotions,
    orders: (raw.orders ?? []).map(migrateOrder),
    reviews: raw.reviews ?? [],
    settings: {
      ...settings,
      deliveryZones: settings.deliveryZones ?? [],
    },
  };
}

async function readDatabase(): Promise<Database> {
  try {
    const file = await fs.readFile(DATA_FILE, "utf8");
    return normalise(JSON.parse(file) as RawDatabase);
  } catch {
    // No file yet (first run, or a read-only filesystem) — serve the seed.
    return normalise(null);
  }
}

async function writeDatabase(db: Database): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
}

/** Read → mutate → write, one caller at a time. */
async function mutate<T>(fn: (db: Database) => T | Promise<T>): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await readDatabase();
    const result = await fn(db);
    await writeDatabase(db);
    return result;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

/* ---------- Reads ---------- */

export async function getMenu(): Promise<MenuData> {
  const db = await readDatabase();
  const categories = [...db.categories].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  // Dish sortOrder restarts within each category, so sort by category first.
  const categoryRank = new Map(
    categories.map((category, index) => [category.id, index]),
  );
  const dishes = [...db.dishes].sort((a, b) => {
    const rank =
      (categoryRank.get(a.categoryId) ?? 99) -
      (categoryRank.get(b.categoryId) ?? 99);
    return rank !== 0 ? rank : a.sortOrder - b.sortOrder;
  });

  return {
    categories,
    dishes,
    optionGroups: db.optionGroups,
    meals: db.meals,
    promotions: db.promotions,
  };
}

/**
 * Menu limited to what a guest may actually order. The server prices orders
 * against this, so anything filtered out here can't be bought.
 */
export async function getPublicMenu(): Promise<MenuData> {
  const menu = await getMenu();
  const dishes = menu.dishes.filter(
    (dish) => dish.isAvailable && dish.variants.length > 0,
  );
  const dishIds = new Set(dishes.map((dish) => dish.id));

  return {
    categories: menu.categories.filter((category) =>
      dishes.some((dish) => dish.categoryId === category.id),
    ),
    dishes,
    optionGroups: menu.optionGroups.map((group) => ({
      ...group,
      options: group.options.filter((option) => option.isAvailable),
    })),
    meals: menu.meals
      .filter((meal) => meal.isActive)
      .map((meal) => ({
        ...meal,
        dishIds: meal.dishIds.filter((id) => dishIds.has(id)),
      }))
      .filter((meal) => meal.dishIds.length > 0),
    promotions: menu.promotions.filter((promotion) => promotion.isActive),
  };
}

export async function getSettings(): Promise<SiteSettings> {
  return (await readDatabase()).settings;
}

export async function getDish(id: string): Promise<Dish | null> {
  const db = await readDatabase();
  return db.dishes.find((dish) => dish.id === id) ?? null;
}

export async function listReviews(): Promise<Review[]> {
  return (await readDatabase()).reviews;
}

export async function listPublishedReviews(): Promise<Review[]> {
  return (await readDatabase()).reviews.filter((review) => review.isPublished);
}

export async function listOrders(): Promise<Order[]> {
  const db = await readDatabase();
  return [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------- Writes ---------- */

export async function saveDish(
  input: Omit<Dish, "id"> & { id?: string },
): Promise<Dish> {
  return mutate((db) => {
    if (input.id) {
      const index = db.dishes.findIndex((dish) => dish.id === input.id);
      if (index >= 0) {
        const updated = { ...db.dishes[index], ...input, id: input.id };
        db.dishes[index] = updated;
        return updated;
      }
    }
    const created: Dish = { ...input, id: input.id ?? randomUUID() };
    db.dishes.push(created);
    return created;
  });
}

export async function deleteDish(id: string): Promise<void> {
  await mutate((db) => {
    db.dishes = db.dishes.filter((dish) => dish.id !== id);
    db.meals = db.meals.map((meal) => ({
      ...meal,
      dishIds: meal.dishIds.filter((dishId) => dishId !== id),
    }));
  });
}

export async function setDishAvailability(
  id: string,
  isAvailable: boolean,
): Promise<void> {
  await mutate((db) => {
    const dish = db.dishes.find((item) => item.id === id);
    if (dish) dish.isAvailable = isAvailable;
  });
}

export async function saveOptionGroup(group: OptionGroup): Promise<void> {
  await mutate((db) => {
    const index = db.optionGroups.findIndex((item) => item.id === group.id);
    if (index >= 0) db.optionGroups[index] = group;
    else db.optionGroups.push(group);
  });
}

export async function deleteOptionGroup(id: string): Promise<void> {
  await mutate((db) => {
    db.optionGroups = db.optionGroups.filter((group) => group.id !== id);
    db.dishes = db.dishes.map((dish) => ({
      ...dish,
      optionGroupIds: dish.optionGroupIds.filter((groupId) => groupId !== id),
    }));
    db.meals = db.meals.map((meal) => ({
      ...meal,
      optionGroupIds: meal.optionGroupIds.filter((groupId) => groupId !== id),
    }));
  });
}

export async function saveMeal(meal: Meal): Promise<void> {
  await mutate((db) => {
    const index = db.meals.findIndex((item) => item.id === meal.id);
    if (index >= 0) db.meals[index] = meal;
    else db.meals.push(meal);
  });
}

export async function deleteMeal(id: string): Promise<void> {
  await mutate((db) => {
    db.meals = db.meals.filter((meal) => meal.id !== id);
  });
}

export async function savePromotion(promotion: Promotion): Promise<void> {
  await mutate((db) => {
    const index = db.promotions.findIndex((item) => item.id === promotion.id);
    if (index >= 0) db.promotions[index] = promotion;
    else db.promotions.push(promotion);
  });
}

export async function deletePromotion(id: string): Promise<void> {
  await mutate((db) => {
    db.promotions = db.promotions.filter((promotion) => promotion.id !== id);
  });
}

export async function saveReview(
  input: Omit<Review, "id"> & { id?: string },
): Promise<Review> {
  return mutate((db) => {
    if (input.id) {
      const index = db.reviews.findIndex((review) => review.id === input.id);
      if (index >= 0) {
        const updated = { ...db.reviews[index], ...input, id: input.id };
        db.reviews[index] = updated;
        return updated;
      }
    }
    const created: Review = { ...input, id: input.id ?? randomUUID() };
    db.reviews.push(created);
    return created;
  });
}

export async function deleteReview(id: string): Promise<void> {
  await mutate((db) => {
    db.reviews = db.reviews.filter((review) => review.id !== id);
  });
}

export async function updateSettings(
  patch: Partial<SiteSettings>,
): Promise<SiteSettings> {
  return mutate((db) => {
    db.settings = { ...db.settings, ...patch };
    return db.settings;
  });
}

/** Sequential, human-readable reference such as `TS-1043`. */
function nextReference(orders: Order[]): string {
  const highest = orders.reduce((max, order) => {
    const numeric = Number.parseInt(order.reference.replace(/\D/g, ""), 10);
    return Number.isFinite(numeric) && numeric > max ? numeric : max;
  }, 1000);
  return `TS-${highest + 1}`;
}

export async function createOrder(
  input: Omit<Order, "id" | "reference" | "createdAt" | "status">,
): Promise<Order> {
  return mutate((db) => {
    const order: Order = {
      ...input,
      id: randomUUID(),
      reference: nextReference(db.orders),
      createdAt: new Date().toISOString(),
      status: "new",
    };
    db.orders.push(order);
    return order;
  });
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus,
): Promise<void> {
  await mutate((db) => {
    const order = db.orders.find((item) => item.id === id);
    if (order) order.status = status;
  });
}
