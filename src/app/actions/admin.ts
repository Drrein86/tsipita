"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  assertAdmin,
  endAdminSession,
  isAdminConfigured,
  startAdminSession,
  verifyPassword,
} from "@/lib/auth";
import {
  deleteDish,
  deleteMeal,
  deleteOptionGroup,
  deletePromotion,
  deleteReview,
  saveDish,
  saveMeal,
  saveOptionGroup,
  savePromotion,
  saveReview,
  setDishAvailability,
  updateOrderStatus,
  updateSettings,
} from "@/lib/store";
import type { OrderStatus } from "@/lib/types";
import {
  dishFormSchema,
  mealFormSchema,
  optionGroupFormSchema,
  promotionFormSchema,
  reviewFormSchema,
  settingsFormSchema,
} from "@/lib/validation";

export type ActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/** Public pages are prerendered, so every mutation has to invalidate them. */
function revalidatePublic() {
  revalidatePath("/", "layout");
}

function toFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fieldErrors;
}

/* ---------- Session ---------- */

export async function loginAction(
  _previous: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  if (!isAdminConfigured()) {
    return {
      ok: false,
      error:
        "אזור הניהול לא הוגדר. יש להגדיר ADMIN_PASSWORD ו-ADMIN_SESSION_SECRET בשרת.",
    };
  }

  const password = formData.get("password");
  if (typeof password !== "string" || password.length === 0) {
    return { ok: false, error: "נא להזין סיסמה" };
  }

  if (!verifyPassword(password)) {
    // Small delay to blunt rapid-fire guessing.
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: false, error: "סיסמה שגויה" };
  }

  await startAdminSession();
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await endAdminSession();
  redirect("/admin/login");
}

/* ---------- Menu ---------- */

export async function saveDishAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = dishFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const slug =
    data.name
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/g, "") || "dish";

  await saveDish({
    id: data.id,
    slug,
    name: data.name,
    description: data.description,
    categoryId: data.categoryId,
    variants: data.variants,
    optionGroupIds: data.optionGroupIds,
    imageUrl: data.imageUrl === "" ? null : data.imageUrl,
    badges: data.badges,
    isAvailable: data.isAvailable,
    sortOrder: data.sortOrder,
  });

  revalidatePublic();
  revalidatePath("/admin/menu");
  return { ok: true, message: "המנה נשמרה" };
}

export async function deleteDishAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await deleteDish(id);
  revalidatePublic();
  revalidatePath("/admin/menu");
  return { ok: true, message: "המנה נמחקה" };
}

export async function toggleDishAction(
  id: string,
  isAvailable: boolean,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await setDishAvailability(id, isAvailable);
  revalidatePublic();
  revalidatePath("/admin/menu");
  return { ok: true };
}

export async function saveOptionGroupAction(
  payload: unknown,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = optionGroupFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  await saveOptionGroup(parsed.data);
  revalidatePublic();
  revalidatePath("/admin/addons");
  return { ok: true, message: "קבוצת האפשרויות נשמרה" };
}

export async function deleteOptionGroupAction(
  id: string,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await deleteOptionGroup(id);
  revalidatePublic();
  revalidatePath("/admin/addons");
  return { ok: true, message: "הקבוצה נמחקה" };
}

/* ---------- Meals ---------- */

export async function saveMealAction(payload: unknown): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = mealFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  await saveMeal(parsed.data);
  revalidatePublic();
  revalidatePath("/admin/meals");
  return { ok: true, message: "הארוחה נשמרה" };
}

export async function deleteMealAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await deleteMeal(id);
  revalidatePublic();
  revalidatePath("/admin/meals");
  return { ok: true, message: "הארוחה נמחקה" };
}

/* ---------- Promotions ---------- */

export async function savePromotionAction(
  payload: unknown,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = promotionFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  await savePromotion({
    id: data.id ?? `promo-${Date.now()}`,
    title: data.title,
    description: data.description,
    percentOff: data.percentOff,
    isActive: data.isActive,
  });

  revalidatePublic();
  revalidatePath("/admin/promotions");
  return { ok: true, message: "המבצע נשמר" };
}

export async function deletePromotionAction(
  id: string,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await deletePromotion(id);
  revalidatePublic();
  revalidatePath("/admin/promotions");
  return { ok: true, message: "המבצע נמחק" };
}

/* ---------- Reviews ---------- */

export async function saveReviewAction(
  payload: unknown,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = reviewFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  await saveReview(parsed.data);
  revalidatePublic();
  revalidatePath("/admin/reviews");
  return { ok: true, message: "הביקורת נשמרה" };
}

export async function deleteReviewAction(id: string): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  await deleteReview(id);
  revalidatePublic();
  revalidatePath("/admin/reviews");
  return { ok: true, message: "הביקורת נמחקה" };
}

/* ---------- Settings ---------- */

export async function saveSettingsAction(
  payload: unknown,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  const parsed = settingsFormSchema.safeParse(payload);
  if (!parsed.success) {
    return {
      ok: false,
      error: "יש לתקן את הפרטים",
      fieldErrors: toFieldErrors(parsed.error.issues),
    };
  }

  await updateSettings(parsed.data);
  revalidatePublic();
  revalidatePath("/admin/settings");
  return { ok: true, message: "ההגדרות נשמרו" };
}

/* ---------- Orders ---------- */

const ORDER_STATUSES: OrderStatus[] = [
  "new",
  "confirmed",
  "preparing",
  "ready",
  "completed",
  "cancelled",
];

export async function updateOrderStatusAction(
  id: string,
  status: string,
): Promise<ActionResult> {
  const auth = await assertAdmin();
  if (!auth.ok) return auth;

  if (!ORDER_STATUSES.includes(status as OrderStatus)) {
    return { ok: false, error: "סטטוס לא חוקי" };
  }

  await updateOrderStatus(id, status as OrderStatus);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return { ok: true, message: "הסטטוס עודכן" };
}
