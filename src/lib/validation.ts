import { z } from "zod";

import { MAX_LINE_QTY, NOTE_MAX } from "./pricing";
import { isValidIsraeliPhone } from "./utils";

const id = z.string().trim().min(1).max(60);

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const selectionSchema = z.object({
  groupId: id,
  optionId: id,
  quantity: z.number().int().min(1).max(20),
});

export const lineChoiceSchema = z.object({
  dishId: id,
  variantId: id,
  selections: z.array(selectionSchema).max(60),
  mealId: id.nullable(),
  mealSelections: z.array(selectionSchema).max(20),
  note: z.string().max(NOTE_MAX * 2).nullable(),
  quantity: z.number().int().min(1).max(MAX_LINE_QTY),
});

const optionalField = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "הטקסט ארוך מדי")
    .optional()
    .nullable()
    .transform((value) => (value ? value : null));

export const addressSchema = z.object({
  city: z.string().trim().min(1, "נא לבחור עיר").max(60),
  street: z.string().trim().min(2, "נא להזין רחוב").max(80, "שם הרחוב ארוך מדי"),
  houseNumber: z
    .string()
    .trim()
    .min(1, "נא להזין מספר בית")
    .max(10, "מספר בית לא תקין")
    .regex(/^[0-9]+[א-תa-zA-Z]?(\/[0-9]+[א-תa-zA-Z]?)?$/, "מספר בית לא תקין"),
  apartment: optionalField(60),
  courierNote: optionalField(160),
});

export const checkoutSchema = z
  .object({
    customerName: z
      .string()
      .trim()
      .min(2, "נא להזין שם מלא")
      .max(60, "השם ארוך מדי"),
    phone: z
      .string()
      .trim()
      .refine(isValidIsraeliPhone, "מספר טלפון לא תקין"),
    email: z
      .string()
      .trim()
      .max(120, "כתובת המייל ארוכה מדי")
      .optional()
      .nullable()
      .transform((value) => (value ? value.toLowerCase() : null))
      .refine((value) => value === null || EMAIL_PATTERN.test(value), "כתובת מייל לא תקינה"),
    orderType: z.enum(["pickup", "delivery"]),
    address: z.unknown().optional().nullable(),
    note: optionalField(300),
    paymentMethod: z.enum(["cash", "online"], { message: "נא לבחור אמצעי תשלום" }),
    lines: z.array(lineChoiceSchema).min(1, "הסל ריק").max(60),
    /** What the guest saw. Only compared against — never charged. */
    expectedTotal: z.number().min(0).max(100000),
    /** Same value on a retry, so a double click does not create two orders. */
    idempotencyKey: z.string().uuid(),
  })
  .transform((value, context) => {
    if (value.orderType === "pickup") {
      return { ...value, address: null };
    }
    const address = addressSchema.safeParse(value.address ?? {});
    if (!address.success) {
      for (const issue of address.error.issues) {
        context.addIssue({
          code: "custom",
          path: ["address", ...issue.path],
          message: issue.message,
        });
      }
      return z.NEVER;
    }
    return { ...value, address: address.data };
  });

export type CheckoutInput = z.infer<typeof checkoutSchema>;

/* ---------- Admin forms ---------- */

/**
 * Stored images are site-relative or on the two hosts next.config allows
 * for next/image (Cloudinary, Vercel Blob). Anything else would break at
 * render time and corrupt absolute URLs in the sitemap/schema, so it is
 * refused here. `//host/...` is not site-relative and is refused too.
 */
const imageUrlField = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      value === "" ||
      (value.startsWith("/") && !value.startsWith("//")) ||
      /^https:\/\/(res\.cloudinary\.com|[a-z0-9-]+\.public\.blob\.vercel-storage\.com)\//i.test(
        value,
      ),
    "כתובת תמונה חייבת להתחיל ב-/ או להיות מ-Cloudinary / Vercel Blob",
  );

export const dishFormSchema = z.object({
  id: z.string().optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .refine((value) => value === "" || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value), "כתובת באנגלית קטנה, ספרות ומקפים"),
  name: z.string().trim().min(1, "נא להזין שם מנה").max(60),
  description: z.string().trim().max(300),
  categoryId: z.string().min(1),
  imageUrl: imageUrlField,
  variants: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        label: z.string().trim().min(1, "נא להזין שם אפשרות").max(60),
        price: z.number().min(0).max(9999),
      }),
    )
    .min(1, "נדרשת לפחות אפשרות הגשה אחת")
    .refine(
      (variants) => new Set(variants.map((variant) => variant.id)).size === variants.length,
      "לכל אפשרות צריך מזהה אחר",
    ),
  optionGroupIds: z.array(z.string()).max(20),
  badges: z.array(z.enum(["bestseller", "new", "signature"])).max(3),
  isAvailable: z.boolean(),
  sortOrder: z.number().int().min(0).max(999),
});

export type DishFormInput = z.infer<typeof dishFormSchema>;

export const categoryFormSchema = z.object({
  id: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "נא להזין מזהה")
    .max(40)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "מזהה באנגלית קטנה, ספרות ומקפים"),
  name: z.string().trim().min(1, "נא להזין שם קטגוריה").max(60),
  tagline: optionalField(120),
  sortOrder: z.number().int().min(0).max(999),
});

export type CategoryFormInput = z.infer<typeof categoryFormSchema>;

export const optionGroupFormSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(1, "נא להזין מזהה")
      .max(40)
      .regex(/^[a-z0-9-]+$/, "מזהה באנגלית קטנה, ספרות ומקפים"),
    name: z.string().trim().min(1, "נא להזין שם קבוצה").max(60),
    description: optionalField(160),
    minSelect: z.number().int().min(0).max(20),
    maxSelect: z.number().int().min(1).max(20).nullable(),
    options: z
      .array(
        z.object({
          id: z
            .string()
            .trim()
            .min(1)
            .max(40)
            .regex(/^[a-z0-9-]+$/, "מזהה באנגלית קטנה, ספרות ומקפים"),
          label: z.string().trim().min(1, "נא להזין שם אפשרות").max(60),
          price: z.number().min(0).max(9999),
          included: z.boolean(),
          maxQuantity: z.number().int().min(1).max(10),
          isAvailable: z.boolean(),
          referenceDishId: z.string().trim().max(60).nullable(),
        }),
      )
      .min(1, "נדרשת לפחות אפשרות אחת")
      .max(40),
  })
  .superRefine((group, context) => {
    if (group.maxSelect !== null && group.minSelect > group.maxSelect) {
      context.addIssue({
        code: "custom",
        path: ["minSelect"],
        message: "המינימום גדול מהמקסימום",
      });
    }
    if (group.minSelect > group.options.length) {
      context.addIssue({
        code: "custom",
        path: ["minSelect"],
        message: "אין מספיק אפשרויות כדי לעמוד במינימום",
      });
    }
    const ids = group.options.map((option) => option.id);
    if (new Set(ids).size !== ids.length) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "לכל אפשרות צריך מזהה אחר",
      });
    }
    const includedCount = group.options.filter((option) => option.included).length;
    if (group.maxSelect !== null && includedCount > group.maxSelect) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "יותר אפשרויות כלולות ממה שמותר לבחור",
      });
    }
  });

export const mealFormSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "נא להזין מזהה")
    .max(40)
    .regex(/^[a-z0-9-]+$/, "מזהה באנגלית קטנה, ספרות ומקפים"),
  name: z.string().trim().min(1, "נא להזין שם ארוחה").max(60),
  description: optionalField(160),
  price: z.number().min(0).max(9999),
  imageUrl: imageUrlField.transform((value) => (value === "" ? null : value)),
  optionGroupIds: z.array(z.string()).min(1, "נא לבחור ממה הארוחה מורכבת").max(10),
  dishIds: z.array(z.string()).max(100),
  isActive: z.boolean(),
});

const timeSchema = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "שעה בפורמט HH:MM")
  .nullable();

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === "" || /^https?:\/\//.test(value),
    "כתובת חייבת להתחיל ב-http",
  )
  .transform((value) => (value === "" ? null : value));

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value));

export const notificationSettingsSchema = z.object({
  notificationEmail: z
    .string()
    .trim()
    .max(120)
    .refine(
      (value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "כתובת מייל לא תקינה",
    )
    .transform((value) => (value === "" ? null : value)),
  notificationWhatsapp: z
    .string()
    .trim()
    .max(20)
    .refine(
      (value) => value === "" || isValidIsraeliPhone(value),
      "מספר טלפון לא תקין",
    )
    .transform((value) => (value === "" ? null : value)),
  emailEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  customerEmailEnabled: z.boolean(),
  customerWhatsappEnabled: z.boolean(),
});

export const specialHourSchema = z
  .object({
    id: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "תאריך לא תקין"),
    label: optionalText(60),
    isClosed: z.boolean(),
    opens: timeSchema,
    closes: timeSchema,
  })
  .superRefine((value, context) => {
    if (!value.isClosed && (!value.opens || !value.closes)) {
      context.addIssue({ code: "custom", path: ["opens"], message: "נא להזין שעות, או לסמן סגור" });
    }
  });

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(120)
  .refine((value) => EMAIL_PATTERN.test(value), "כתובת מייל לא תקינה");

export const adminUserSchema = z.object({
  id: z.string().optional(),
  email: emailField,
  name: z.string().trim().min(1, "נא להזין שם").max(60),
  role: z.enum(["OWNER", "MANAGER", "STAFF"]),
  isActive: z.boolean(),
  /** Required for a new user; optional when editing. */
  password: z.string().max(200).optional(),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "נא להזין סיסמה").max(200),
});

export const settingsFormSchema = z.object({
  businessName: z.string().trim().min(1).max(60),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (value) => value === "" || isValidIsraeliPhone(value),
      "מספר טלפון לא תקין",
    )
    .transform((value) => (value === "" ? null : value)),
  street: optionalText(120),
  city: optionalText(60),
  mapsUrl: optionalUrl,
  wazeUrl: optionalUrl,
  whatsapp: optionalText(20),
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  announcement: optionalText(160),
  deliveryEnabled: z.boolean(),
  deliveryZones: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(40),
        city: z.string().trim().min(2, "נא להזין שם עיר").max(60),
        fee: z.number().min(0).max(200),
        minOrder: z.number().min(0).max(1000),
        isActive: z.boolean(),
      }),
    )
    .max(40),
  deliveryNote: optionalText(160),
  minOrder: z.number().min(0).max(1000),
  acceptingOrders: z.boolean(),
  closedMessage: optionalText(160),
  publicEmail: z
    .string()
    .trim()
    .max(120)
    .refine((value) => value === "" || EMAIL_PATTERN.test(value), "כתובת מייל לא תקינה")
    .transform((value) => (value === "" ? null : value.toLowerCase())),
  pickupEnabled: z.boolean(),
  prepTimeMinutes: z.number().int().min(5).max(240).nullable(),
  cashEnabled: z.boolean(),
  onlinePaymentEnabled: z.boolean(),
  openingHours: z
    .array(
      z.object({
        day: z.number().int().min(0).max(6),
        opens: timeSchema,
        closes: timeSchema,
      }).refine((hour) => (hour.opens === null) === (hour.closes === null), {
        message: "נא למלא פתיחה וסגירה, או להשאיר את שתיהן ריקות",
        path: ["opens"],
      }),
    )
    .length(7),
}).superRefine((value, context) => {
  if (!value.pickupEnabled && !value.deliveryEnabled) {
    context.addIssue({ code: "custom", path: ["pickupEnabled"], message: "צריך לאפשר איסוף או משלוח" });
  }
  if (!value.cashEnabled && !value.onlinePaymentEnabled) {
    context.addIssue({ code: "custom", path: ["cashEnabled"], message: "צריך לאפשר לפחות אמצעי תשלום אחד" });
  }
});

export const reviewFormSchema = z.object({
  id: z.string().optional(),
  author: z.string().trim().min(1, "נא להזין שם").max(60),
  body: z.string().trim().min(1, "נא להזין את תוכן הביקורת").max(500),
  rating: z.number().int().min(1).max(5).nullable(),
  source: optionalText(40),
  isPublished: z.boolean(),
});

export const promotionFormSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "נא להזין כותרת").max(80),
  description: z.string().trim().max(160),
  percentOff: z.number().int().min(1).max(100),
  isActive: z.boolean(),
});
