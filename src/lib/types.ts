/** Domain model for the Tsipita menu, cart and orders. */

export type CategoryId = string;

export type Category = {
  id: CategoryId;
  name: string;
  tagline: string | null;
  sortOrder: number;
};

/** A concrete, purchasable form of a dish (bread type / plate) with an absolute price. */
export type Variant = {
  id: string;
  label: string;
  price: number;
};

/** One choice inside an option group: a vegetable, a sauce, a paid extra, a drink… */
export type OptionItem = {
  id: string;
  label: string;
  /**
   * Charge per unit. For an included option the first unit is free and only
   * extra units are charged, so "included, 0 ₪" is a plain free ingredient.
   */
  price: number;
  /** Comes with the dish by default; unticking it is a removal ("בלי בצל"). */
  included: boolean;
  /** How many times the guest may pick it. 1 means a plain on/off choice. */
  maxQuantity: number;
  isAvailable: boolean;
  /**
   * The à-la-carte dish this option stands for (fries, a can…). Used only to
   * work out a meal's real saving, never to charge anything.
   */
  referenceDishId: string | null;
};

/**
 * Shared list of choices. Dishes and meals point at groups by id, so the card,
 * the dish dialog, the cart and the server all read the same definition.
 */
export type OptionGroup = {
  id: string;
  name: string;
  description: string | null;
  /** Distinct options that must be picked. 0 makes the group optional. */
  minSelect: number;
  /** Distinct options that may be picked. `null` means no limit; 1 renders as a radio list. */
  maxSelect: number | null;
  options: OptionItem[];
};

/** A dish + sides bundle, e.g. "ארוחה: מנה, צ'יפס ושתייה". */
export type Meal = {
  id: string;
  name: string;
  description: string | null;
  /** Added to the dish price when the guest switches to the meal. */
  price: number;
  imageUrl: string | null;
  /** What the meal is made of — e.g. the fries group and the drink group. */
  optionGroupIds: string[];
  /** Dishes the meal can be ordered with. */
  dishIds: string[];
  isActive: boolean;
};

export type DishBadge = "bestseller" | "new" | "signature";

export type Dish = {
  id: string;
  slug: string;
  name: string;
  description: string;
  categoryId: CategoryId;
  variants: Variant[];
  /** Option groups shown for this dish, in display order. */
  optionGroupIds: string[];
  imageUrl: string | null;
  badges: DishBadge[];
  isAvailable: boolean;
  sortOrder: number;
};

export type Promotion = {
  id: string;
  title: string;
  description: string;
  /** Percentage off the cart subtotal (1-100). */
  percentOff: number;
  isActive: boolean;
};

/**
 * Only reviews the owner actually received and is allowed to publish. Nothing
 * is seeded here — an empty list simply hides the section.
 */
export type Review = {
  id: string;
  author: string;
  body: string;
  /** 1-5, or `null` when the source gave no numeric score. */
  rating: number | null;
  /** Where it came from, e.g. "Google". */
  source: string | null;
  isPublished: boolean;
};

export type OpeningHour = {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  /** `null` on both fields means closed that day. */
  opens: string | null;
  closes: string | null;
};

export type OrderType = "pickup" | "delivery";

/** A city the restaurant delivers to, with its own fee and minimum. */
export type DeliveryZone = {
  id: string;
  city: string;
  fee: number;
  minOrder: number;
  isActive: boolean;
};

/** A date-specific override (holiday, event). `date` is `YYYY-MM-DD` in Israel time. */
export type SpecialHour = {
  id: string;
  date: string;
  label: string | null;
  isClosed: boolean;
  opens: string | null;
  closes: string | null;
};

export type SiteSettings = {
  /** Legal / display name of the business. */
  businessName: string;
  /** Every contact field is `null` until the owner verifies it in the admin. */
  phone: string | null;
  whatsapp: string | null;
  publicEmail: string | null;
  street: string | null;
  city: string | null;
  mapsUrl: string | null;
  wazeUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  openingHours: OpeningHour[];
  specialHours: SpecialHour[];
  pickupEnabled: boolean;
  /**
   * Delivery is offered only when this is on *and* at least one active zone
   * exists — the server enforces both.
   */
  deliveryEnabled: boolean;
  deliveryZones: DeliveryZone[];
  deliveryNote: string | null;
  minOrder: number;
  /** Shown as a strip under the header when set. */
  announcement: string | null;
  /** Manual "closed for now" switch. */
  acceptingOrders: boolean;
  closedMessage: string | null;
  /** Shown only when the owner set a realistic figure. */
  prepTimeMinutes: number | null;
  cashEnabled: boolean;
  /** Owner's switch. Online payment is offered only if a provider is also configured. */
  onlinePaymentEnabled: boolean;
};

/* ---------- Choices & cart ---------- */

/** What the guest picked from one option. Absent included options are removals. */
export type Selection = {
  groupId: string;
  optionId: string;
  quantity: number;
};

/**
 * Everything the guest decided about one line — and nothing about price. This
 * is what the browser sends; the server turns it into a priced `CartLine`.
 */
export type LineChoice = {
  dishId: string;
  variantId: string;
  selections: Selection[];
  mealId: string | null;
  mealSelections: Selection[];
  note: string | null;
  quantity: number;
};

export type ResolvedOption = {
  groupId: string;
  groupName: string;
  optionId: string;
  label: string;
  quantity: number;
  included: boolean;
  /** From a pick-one group (spice level, drink) — always worth showing in a summary. */
  single: boolean;
  /** What these units add to one dish. */
  charge: number;
};

export type ResolvedRemoval = {
  groupId: string;
  optionId: string;
  label: string;
};

export type ResolvedMeal = {
  id: string;
  name: string;
  price: number;
  options: ResolvedOption[];
  /** Real saving against ordering the same parts separately; 0 when there is none. */
  savings: number;
};

export type CartLine = {
  /** Stable key derived from every choice, so identical lines merge. */
  key: string;
  dishId: string;
  dishName: string;
  imageUrl: string | null;
  variantId: string;
  variantLabel: string;
  variantPrice: number;
  options: ResolvedOption[];
  removals: ResolvedRemoval[];
  meal: ResolvedMeal | null;
  note: string | null;
  quantity: number;
  /** Dish + options + meal, for one unit. */
  unitPrice: number;
};

export type CartTotals = {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  itemCount: number;
};

/* ---------- Orders ---------- */

/** Kitchen / fulfilment state. Never encodes payment. */
export type OrderStatus =
  | "PENDING_PAYMENT"
  | "PENDING_CONFIRMATION"
  | "CONFIRMED"
  | "PREPARING"
  | "READY"
  | "OUT_FOR_DELIVERY"
  | "COMPLETED"
  | "CANCELLED";

export type PaymentStatus =
  | "UNPAID"
  | "PENDING"
  | "PAID"
  | "FAILED"
  | "CANCELLED"
  | "REFUND_PENDING"
  | "REFUNDED";

export type PaymentMethod = "cash" | "online";

export type NotificationStatus = "PENDING" | "PROCESSING" | "SENT" | "FAILED" | "SKIPPED";

export type DeliveryAddress = {
  city: string;
  street: string;
  houseNumber: string;
  /** Entrance, floor, apartment — free text. */
  apartment: string | null;
  courierNote: string | null;
};

export type Order = {
  id: string;
  /** `TS-1001` — shown to the guest and the kitchen. */
  reference: string;
  number: number;
  createdAt: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  customerName: string;
  phone: string;
  email: string | null;
  orderType: OrderType;
  address: DeliveryAddress | null;
  note: string | null;
  lines: CartLine[];
  totals: CartTotals;
  promotionTitle: string | null;
  estimatedReadyAt: string | null;
  cancelReason: string | null;
};

/** What the guest's own status page may show. No id, no internal fields. */
export type PublicOrder = Pick<
  Order,
  | "reference"
  | "createdAt"
  | "status"
  | "paymentStatus"
  | "paymentMethod"
  | "customerName"
  | "phone"
  | "orderType"
  | "address"
  | "note"
  | "lines"
  | "totals"
  | "estimatedReadyAt"
>;

/** Internal inbox. Loaded only for admin and server-side notices. */
export type NotificationSettings = {
  /** The address stored in the DB (what the admin form edits) — never the env one. */
  notificationEmail: string | null;
  /** ORDER_NOTIFICATION_EMAIL is set on the server and wins over the stored field. */
  emailFromEnv: boolean;
  notificationWhatsapp: string | null;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  customerEmailEnabled: boolean;
  customerWhatsappEnabled: boolean;
};

export type ChannelStatus = "connected" | "waiting" | "failed";

export type MenuData = {
  categories: Category[];
  dishes: Dish[];
  optionGroups: OptionGroup[];
  meals: Meal[];
  promotions: Promotion[];
};

/** Initial data set written by `prisma/seed`. */
export type SeedData = MenuData & {
  settings: SiteSettings;
  reviews: Review[];
};
