import type { Dish, OptionGroup, SeedData } from "./types";

/**
 * Opening data set. Dish prices and bread options come straight from the menu
 * the owner supplied. Contact details are intentionally `null` until they are
 * verified and filled in through the admin.
 *
 * The vegetable, sauce and spice lists follow the examples in the brief and
 * carry no charge; the owner confirms or edits them in the admin. Meal drink
 * upgrades are the real price differences between the drinks on the menu.
 *
 * The photographs under /images are AI-generated placeholders; replace them
 * with real shots of the restaurant's food before launch.
 */

export const CATEGORY_MAINS = "mains";
export const CATEGORY_SIDES = "sides";
export const CATEGORY_DRINKS = "drinks";

export const GROUP_BURGER = "burger-extras";
export const GROUP_VEGGIES = "veggies";
export const GROUP_BURGER_VEGGIES = "burger-veggies";
export const GROUP_SAUCES = "sauces";
export const GROUP_SPICE = "spice";
export const GROUP_MEAL_FRIES = "meal-fries";
export const GROUP_MEAL_DRINK = "meal-drink";

export const MEAL_CLASSIC = "classic-meal";

const option = (
  id: string,
  label: string,
  extra: Partial<OptionGroup["options"][number]> = {},
): OptionGroup["options"][number] => ({
  id,
  label,
  price: 0,
  included: false,
  maxQuantity: 1,
  isAvailable: true,
  referenceDishId: null,
  ...extra,
});

export const seedOptionGroups: OptionGroup[] = [
  {
    // Owner's Excel (2026-12-26): salads & extras for pitas/baguettes.
    id: GROUP_VEGGIES,
    name: "סלטים ותוספות",
    description: "הכול בפנים. אפשר להוריד מה שלא בא לך.",
    minSelect: 0,
    maxSelect: null,
    options: [
      option("hummus", "חומוס", { included: true }),
      option("tahini", "טחינה", { included: true }),
      option("amba", "עמבה", { included: true }),
      option("chimichurri", "צ'ימיצ'ורי", { included: true }),
      option("red-cabbage", "כרוב אדום", { included: true }),
      option("white-cabbage", "כרוב לבן", { included: true }),
      option("spicy-salad", "סלט חריף", { included: true }),
    ],
  },
  {
    // Owner's Excel: extras for hamburger & crispy chicken.
    id: GROUP_BURGER_VEGGIES,
    name: "ירקות ותוספות",
    description: "הכול בפנים. אפשר להוריד מה שלא בא לך.",
    minSelect: 0,
    maxSelect: null,
    options: [
      option("lettuce", "חסה", { included: true }),
      option("purple-onion", "בצל סגול", { included: true }),
      option("onion-jam", "ריבת בצל", { included: true }),
      option("pickles", "חמוצים", { included: true }),
    ],
  },
  {
    id: GROUP_SAUCES,
    name: "רטבים",
    description: null,
    minSelect: 0,
    maxSelect: null,
    options: [
      option("aioli", "איולי"),
      option("mint-aioli", "איולי נענע"),
      option("plum-sauce", "שזיפים"),
      option("sweet-chili", "צ'ילי מתוק"),
      option("hot-chili", "צ'ילי חריף"),
      option("thousand-islands", "אלף האיים"),
      option("mayo", "מיונז"),
    ],
  },
  {
    id: GROUP_SPICE,
    name: "חריף",
    description: null,
    minSelect: 1,
    maxSelect: 1,
    options: [
      option("no-spice", "ללא חריף", { included: true }),
      option("spice-side", "חריף בצד"),
      option("spice-inside", "חריף בתוך המנה"),
    ],
  },
  {
    id: GROUP_BURGER,
    name: "תוספות המבורגר",
    description: null,
    minSelect: 0,
    maxSelect: null,
    options: [
      option("extra-patty", "קציצה נוספת", { price: 20 }),
      option("asado-extra", "אסאדו", { price: 14 }),
      option("fried-egg", "ביצת עין", { price: 8 }),
      option("confit-garlic", "שום קונפי", { price: 6 }),
    ],
  },
  {
    id: GROUP_MEAL_FRIES,
    name: "צ'יפס",
    description: null,
    minSelect: 1,
    maxSelect: 1,
    options: [
      option("meal-fries", "צ'יפס קריספי", {
        included: true,
        referenceDishId: "crispy-fries",
      }),
    ],
  },
  {
    id: GROUP_MEAL_DRINK,
    name: "שתייה",
    description: "פחית כלולה, בטעם לבחירה. אפשר לשדרג לבקבוק.",
    minSelect: 1,
    maxSelect: 1,
    options: [
      option("meal-can-cola", "פחית קולה", { included: true, referenceDishId: "can-cola" }),
      option("meal-can-zero", "פחית זירו", { included: true, referenceDishId: "can-zero" }),
      option("meal-can-fanta", "פחית פנטה", { included: true, referenceDishId: "can-fanta" }),
      option("meal-can-sprite", "פחית ספרייט", { included: true, referenceDishId: "can-sprite" }),
      option("meal-water", "מים", { referenceDishId: "water" }),
      option("meal-soda", "סודה", { referenceDishId: "soda" }),
      // Bottle price was blank in the owner's Excel; +2 keeps the existing
      // site bottle price (12) until the owner confirms.
      option("meal-bottle-cola", "בקבוק קולה", { price: 2, referenceDishId: "bottle-cola" }),
      option("meal-bottle-zero", "בקבוק זירו", { price: 2, referenceDishId: "bottle-zero" }),
    ],
  },
];

const SANDWICH_GROUPS = [GROUP_VEGGIES, GROUP_SAUCES, GROUP_SPICE];
const BURGER_GROUPS = [GROUP_BURGER_VEGGIES, GROUP_SAUCES, GROUP_SPICE];

/** URLs already indexed by search engines — kept as they were. */
const PUBLISHED_SLUGS: Record<string, string> = {
  hamburger: "burger",
  pargiyot: "pargit",
  arayes: "arais",
};

const main = (
  dish: Omit<Dish, "slug" | "categoryId" | "isAvailable" | "optionGroupIds"> & {
    optionGroupIds?: string[];
  },
): Dish => ({
  slug: PUBLISHED_SLUGS[dish.id] ?? dish.id,
  categoryId: CATEGORY_MAINS,
  isAvailable: true,
  ...dish,
  optionGroupIds: dish.optionGroupIds ?? SANDWICH_GROUPS,
});

const simple = (
  id: string,
  name: string,
  categoryId: string,
  price: number,
  imageUrl: string,
  sortOrder: number,
): Dish => ({
  id,
  slug: id,
  name,
  description: "",
  categoryId,
  variants: [
    {
      id: categoryId === CATEGORY_DRINKS ? "unit" : "portion",
      label: categoryId === CATEGORY_DRINKS ? "יחידה" : "מנה",
      price,
    },
  ],
  optionGroupIds: [],
  imageUrl,
  badges: [],
  isAvailable: true,
  sortOrder,
});

export const seedDishes: Dish[] = [
  main({
    id: "sabich",
    name: "סביח",
    description: "חציל, ביצה וסלטים בפיתה.",
    variants: [{ id: "pita", label: "פיתה", price: 27 }],
    imageUrl: "/images/dish-sabich.jpg",
    badges: [],
    sortOrder: 1,
  }),
  main({
    id: "schnitzel",
    name: "שניצל",
    description: "שניצל טרי, בלחם לפי הבחירה שלך.",
    variants: [
      { id: "pita", label: "פיתה", price: 46 },
      { id: "challah", label: "חלה", price: 42 },
      { id: "baguette", label: "בגט", price: 50 },
      { id: "frena", label: "פרנה", price: 50 },
      { id: "gabata", label: "גבטה", price: 50 },
    ],
    imageUrl: "/images/dish-schnitzel.jpg",
    badges: ["bestseller"],
    sortOrder: 2,
  }),
  main({
    id: "pargiyot",
    name: "פרגית",
    description: "פרגית מהגריל.",
    variants: [
      { id: "pita", label: "פיתה", price: 46 },
      { id: "baguette", label: "בגט", price: 54 },
      { id: "frena", label: "פרנה", price: 54 },
      { id: "gabata", label: "גבטה", price: 54 },
    ],
    imageUrl: "/images/dish-pargiyot.jpg",
    badges: ["bestseller"],
    sortOrder: 3,
  }),
  main({
    id: "kebab",
    name: "קבב",
    description: "קבב על האש.",
    variants: [
      { id: "pita", label: "פיתה", price: 44 },
      { id: "baguette", label: "בגט", price: 52 },
      { id: "frena", label: "פרנה", price: 52 },
      { id: "gabata", label: "גבטה", price: 52 },
    ],
    imageUrl: "/images/dish-kebab.jpg",
    badges: [],
    sortOrder: 4,
  }),
  main({
    id: "merguez",
    name: "מרגז",
    description: "נקניקיית מרגז חריפה מהגריל.",
    variants: [
      { id: "pita", label: "פיתה", price: 46 },
      { id: "baguette", label: "בגט", price: 54 },
      { id: "frena", label: "פרנה", price: 54 },
      { id: "gabata", label: "גבטה", price: 54 },
    ],
    imageUrl: "/images/dish-merguez.jpg",
    badges: [],
    sortOrder: 5,
  }),
  main({
    id: "asado",
    name: "אסאדו",
    description: "אסאדו בבישול ארוך.",
    variants: [
      { id: "pita", label: "פיתה", price: 52 },
      { id: "baguette", label: "בגט", price: 58 },
      { id: "frena", label: "פרנה", price: 58 },
      { id: "gabata", label: "גבטה", price: 58 },
    ],
    imageUrl: "/images/dish-asado.jpg",
    badges: ["signature"],
    sortOrder: 6,
  }),
  main({
    id: "entrecote",
    name: "אנטריקוט",
    description: "אנטריקוט על הגריל.",
    variants: [
      { id: "pita", label: "פיתה", price: 52 },
      { id: "baguette", label: "בגט", price: 60 },
      { id: "frena", label: "פרנה", price: 60 },
      { id: "gabata", label: "גבטה", price: 60 },
    ],
    imageUrl: "/images/dish-entrecote.jpg",
    badges: ["signature"],
    sortOrder: 7,
  }),
  main({
    id: "crispy-chicken",
    name: "קריספי צ'יקן",
    description: "עוף בציפוי קריספי.",
    variants: [{ id: "plate", label: "מנה", price: 52 }],
    optionGroupIds: BURGER_GROUPS,
    imageUrl: "/images/dish-crispy-chicken.jpg",
    badges: [],
    sortOrder: 8,
  }),
  main({
    id: "hamburger",
    name: "המבורגר",
    description: "קציצת בשר טרייה.",
    variants: [{ id: "plate", label: "מנה", price: 54 }],
    optionGroupIds: [...BURGER_GROUPS, GROUP_BURGER],
    imageUrl: "/images/dish-hamburger.jpg",
    badges: ["bestseller"],
    sortOrder: 9,
  }),
  {
    ...main({
    id: "arayes",
    name: "ערייס",
    description: "פיתה ממולאת בשר, צרובה על האש.",
    variants: [{ id: "plate", label: "מנה", price: 44 }],
    imageUrl: "/images/dish-arayes.jpg",
    badges: [],
    sortOrder: 6,
    }),
    categoryId: CATEGORY_MAINS,
  },

  simple("crispy-fries", "צ'יפס קריספי", CATEGORY_SIDES, 16, "/images/side-fries.jpg", 1),
  simple("crispy-wings", "כנפיים קריספי", CATEGORY_SIDES, 36, "/images/side-wings.jpg", 2),
  simple("fried-cauliflower", "כרובית מטוגנת", CATEGORY_SIDES, 18, "/images/side-cauliflower.jpg", 3),
  simple("mashed-balls", "כדורי פירה", CATEGORY_SIDES, 18, "/images/side-mashed-balls.jpg", 4),
  simple("onion-rings", "טבעות בצל", CATEGORY_SIDES, 18, "/images/side-onion-rings.jpg", 5),

  simple("can-cola", "פחית קולה", CATEGORY_DRINKS, 10, "/images/drink-can.jpg", 1),
  simple("can-zero", "פחית זירו", CATEGORY_DRINKS, 10, "/images/drink-can.jpg", 2),
  simple("can-fanta", "פחית פנטה", CATEGORY_DRINKS, 10, "/images/drink-can.jpg", 3),
  simple("can-sprite", "פחית ספרייט", CATEGORY_DRINKS, 10, "/images/drink-can.jpg", 4),
  simple("water", "מים", CATEGORY_DRINKS, 8, "/images/drink-water.jpg", 5),
  simple("soda", "סודה", CATEGORY_DRINKS, 8, "/images/drink-soda.jpg", 6),
  // Bottle prices were blank in the owner's Excel; 12 is the existing site
  // bottle price, kept until the owner confirms.
  simple("bottle-cola", "בקבוק קולה", CATEGORY_DRINKS, 12, "/images/drink-bottle.jpg", 7),
  simple("bottle-zero", "בקבוק זירו", CATEGORY_DRINKS, 12, "/images/drink-bottle.jpg", 8),
  // Owner set Nestea at 12 on 2026-12-28.
  simple("nestea", "נסטי", CATEGORY_DRINKS, 12, "/images/drink-bottle.jpg", 9),
];

export const seedData: SeedData = {
  categories: [
    {
      id: CATEGORY_MAINS,
      name: "המנות שלנו",
      tagline: "בשר על האש, לחם טרי, ביס שלא שוכחים",
      sortOrder: 1,
    },
    {
      id: CATEGORY_SIDES,
      name: "תוספות בצד",
      tagline: "כל מה שהולך מעולה עם הכריך",
      sortOrder: 2,
    },
    {
      id: CATEGORY_DRINKS,
      name: "שתייה",
      tagline: "פחית או בקבוק, בטעם לבחירה — קר, מיד מהמקרר",
      sortOrder: 3,
    },
  ],

  optionGroups: seedOptionGroups,

  meals: [
    {
      id: MEAL_CLASSIC,
      name: "ארוחה",
      description: "המנה, צ'יפס קריספי ושתייה.",
      // Regular meal add-on (owner, 2026-12-28): +26 on every main except
      // the hamburger, which has its own promo meal below.
      price: 26,
      imageUrl: "/images/combo-meal.jpg",
      optionGroupIds: [GROUP_MEAL_FRIES, GROUP_MEAL_DRINK],
      dishIds: seedDishes
        .filter((dish) => dish.categoryId === CATEGORY_MAINS && dish.id !== "hamburger")
        .map((dish) => dish.id),
      isActive: true,
    },
    {
      id: "hamburger-meal-promo",
      name: "ארוחת המבורגר במבצע",
      description: "המבורגר, צ'יפס קריספי ושתייה ב־₪72 במקום ₪80.",
      // Hamburger 54 + 18 = 72 promo total (owner, 2026-12-28).
      price: 18,
      imageUrl: "/images/combo-meal.jpg",
      optionGroupIds: [GROUP_MEAL_FRIES, GROUP_MEAL_DRINK],
      dishIds: ["hamburger"],
      isActive: true,
    },
  ],

  dishes: seedDishes,

  promotions: [],

  settings: {
    businessName: "ציפיתה",
    phone: "08-637-3323",
    whatsapp: null,
    publicEmail: null,
    street: "המרכז המסחרי, מול בנק הפועלים",
    city: "דימונה",
    mapsUrl: null,
    wazeUrl: null,
    instagramUrl: null,
    tiktokUrl: null,
    // Default hours until the owner confirms exact Friday / Motzei Shabbat
    // times in the admin: Sun-Thu 11:00-02:00, Friday before Shabbat,
    // Saturday from Motzei Shabbat. Shabbat itself is closed (the Friday
    // shift ends Friday afternoon; Saturday opens in the evening).
    openingHours: [
      { day: 0, opens: "11:00", closes: "02:00" },
      { day: 1, opens: "11:00", closes: "02:00" },
      { day: 2, opens: "11:00", closes: "02:00" },
      { day: 3, opens: "11:00", closes: "02:00" },
      { day: 4, opens: "11:00", closes: "02:00" },
      { day: 5, opens: "11:00", closes: "16:00" },
      { day: 6, opens: "19:00", closes: "02:00" },
    ],
    specialHours: [],
    pickupEnabled: true,
    deliveryEnabled: true,
    // Owner set delivery fee 20 and minimum order 50 on 2026-12-28.
    deliveryZones: [
      { id: "dimona", city: "דימונה", fee: 20, minOrder: 50, isActive: true },
    ],
    deliveryNote: null,
    minOrder: 50,
    announcement: null,
    acceptingOrders: true,
    closedMessage: null,
    prepTimeMinutes: null,
    cashEnabled: true,
    onlinePaymentEnabled: false,
  },

  /** Populated only through the admin, with the reviewer's permission. */
  reviews: [],
};
