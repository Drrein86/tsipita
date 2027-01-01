"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  archiveDishAction,
  saveDishAction,
  toggleDishAction,
  type ActionResult,
} from "@/app/actions/admin";
import {
  AdminField,
  AdminSelect,
  AdminTextarea,
  Card,
  StatusMessage,
  Toggle,
} from "@/components/admin/ui";
import { DishImage } from "@/components/menu/dish-image";
import { Button } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import type {
  Category,
  Dish,
  DishBadge,
  OptionGroup,
  Variant,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const BADGES: { value: DishBadge; label: string }[] = [
  { value: "bestseller", label: "הכי נמכר" },
  { value: "new", label: "חדש" },
  { value: "signature", label: "המנה שלנו" },
];

type DraftDish = {
  id?: string;
  slug: string;
  name: string;
  description: string;
  categoryId: string;
  imageUrl: string;
  variants: Variant[];
  optionGroupIds: string[];
  badges: DishBadge[];
  isAvailable: boolean;
  sortOrder: number;
};

function toDraft(dish: Dish): DraftDish {
  return {
    id: dish.id,
    slug: dish.slug,
    name: dish.name,
    description: dish.description,
    categoryId: dish.categoryId,
    imageUrl: dish.imageUrl ?? "",
    variants: dish.variants.map((variant) => ({ ...variant })),
    optionGroupIds: [...dish.optionGroupIds],
    badges: [...dish.badges],
    isAvailable: dish.isAvailable,
    sortOrder: dish.sortOrder,
  };
}

function emptyDraft(categoryId: string, sortOrder: number): DraftDish {
  return {
    slug: "",
    name: "",
    description: "",
    categoryId,
    imageUrl: "",
    variants: [{ id: "plate", label: "מנה", price: 0 }],
    optionGroupIds: [],
    badges: [],
    isAvailable: true,
    sortOrder,
  };
}

export function MenuManager({
  dishes,
  categories,
  optionGroups,
  initialCategory = "all",
}: {
  dishes: Dish[];
  categories: Category[];
  optionGroups: OptionGroup[];
  initialCategory?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState(
    categories.some((category) => category.id === initialCategory)
      ? initialCategory
      : "all",
  );
  const [draft, setDraft] = useState<DraftDish | null>(null);
  const [state, setState] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action();
      setState(result);
      if (result.ok) {
        onSuccess?.();
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <StatusMessage state={state} />

      {draft ? (
        <DishEditor
          draft={draft}
          categories={categories}
          optionGroups={optionGroups}
          isPending={isPending}
          fieldErrors={state && !state.ok ? (state.fieldErrors ?? {}) : {}}
          onChange={setDraft}
          onCancel={() => {
            setDraft(null);
            setState(null);
          }}
          onSave={() =>
            run(
              () =>
                saveDishAction({
                  ...draft,
                  variants: draft.variants.map((variant) => ({
                    ...variant,
                    price: Number(variant.price) || 0,
                  })),
                }),
              () => setDraft(null),
            )
          }
        />
      ) : (
        <Card
          title="מנות"
          description="עריכה, הפעלה והשבתה, תמונות, מחירים וסוגי לחם."
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft(
                  emptyDraft(
                    categories[0]?.id ?? "",
                    dishes.length + 1,
                  ),
                );
              }}
            >
              <PlusIcon className="h-4 w-4" />
              מנה חדשה
            </Button>
          }
        >
          <div className="space-y-8">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="חיפוש מנה, שתייה או תוספת…"
                aria-label="חיפוש בתפריט"
                className="border-bone/12 bg-coal/60 text-bone focus:border-brand h-11 min-w-52 flex-1 rounded-full border px-4 text-sm outline-none"
              />
              {[{ id: "all", name: "הכול" }, ...categories].map((category) => (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setCategoryFilter(category.id)}
                  aria-pressed={categoryFilter === category.id}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-bold transition-colors",
                    categoryFilter === category.id
                      ? "bg-brand-dark text-bone border-transparent"
                      : "border-bone/20 text-ash hover:text-bone",
                  )}
                >
                  {category.name}
                </button>
              ))}
            </div>
            {categories
              .filter(
                (category) =>
                  categoryFilter === "all" || category.id === categoryFilter,
              )
              .map((category) => {
              const items = dishes.filter(
                (dish) =>
                  dish.categoryId === category.id &&
                  (query.trim() === "" ||
                    dish.name.includes(query.trim()) ||
                    dish.variants.some((variant) =>
                      variant.label.includes(query.trim()),
                    )),
              );
              if (items.length === 0) return null;

              return (
                <div key={category.id}>
                  <h3 className="text-smoke-gold mb-3 text-sm font-bold tracking-[0.15em] uppercase">
                    {category.name}
                  </h3>
                  <ul className="space-y-2">
                    {items.map((dish) => (
                      <li
                        key={dish.id}
                        className={cn(
                          "border-bone/10 bg-coal/50 flex flex-wrap items-center gap-3 rounded-2xl border p-3",
                          !dish.isAvailable && "opacity-55",
                        )}
                      >
                        <div className="bg-ink relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">
                          <DishImage
                            src={dish.imageUrl}
                            alt={dish.name}
                            sizes="56px"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-bone truncate font-bold">
                            {dish.name}
                          </p>
                          <p className="text-ash truncate text-[0.8rem]">
                            {dish.variants
                              .map(
                                (variant) =>
                                  `${variant.label} ${variant.price}₪`,
                              )
                              .join(" · ")}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              run(() =>
                                toggleDishAction(dish.id, !dish.isAvailable),
                              )
                            }
                            className={cn(
                              "rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition-colors",
                              dish.isAvailable
                                ? "border-smoke-gold/50 text-smoke-gold"
                                : "border-bone/20 text-ash",
                            )}
                          >
                            {dish.isAvailable ? "פעילה" : "מושבתת"}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setState(null);
                              setDraft(toDraft(dish));
                            }}
                            className="border-bone/20 text-bone hover:border-brand rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition-colors"
                          >
                            עריכה
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `להסיר את "${dish.name}" מהתפריט? הזמנות קודמות ישמרו את פרטי המנה.`,
                                )
                              ) {
                                run(() => archiveDishAction(dish.id));
                              }
                            }}
                            aria-label={`מחיקת ${dish.name}`}
                            className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full transition-colors"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

function DishEditor({
  draft,
  categories,
  optionGroups,
  isPending,
  fieldErrors,
  onChange,
  onCancel,
  onSave,
}: {
  draft: DraftDish;
  categories: Category[];
  optionGroups: OptionGroup[];
  isPending: boolean;
  fieldErrors: Partial<Record<string, string>>;
  onChange: (draft: DraftDish) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  function update<K extends keyof DraftDish>(key: K, value: DraftDish[K]) {
    onChange({ ...draft, [key]: value });
  }

  function updateVariant(index: number, patch: Partial<Variant>) {
    const variants = draft.variants.map((variant, position) =>
      position === index ? { ...variant, ...patch } : variant,
    );
    update("variants", variants);
  }

  return (
    <Card title={draft.id ? "עריכת מנה" : "מנה חדשה"}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            id="dish-name"
            label="שם המנה"
            value={draft.name}
            onChange={(event) => update("name", event.target.value)}
            error={fieldErrors.name}
            maxLength={60}
          />
          <AdminField
            id="dish-slug"
            label="כתובת בעמוד (באנגלית)"
            dir="ltr"
            value={draft.slug}
            onChange={(event) => update("slug", event.target.value)}
            error={fieldErrors.slug}
            maxLength={60}
            hint={draft.slug ? `/menu/${draft.slug}` : "ריק = כתובת אוטומטית. שינוי כתובת קיימת פוגע בקישורים ובקידום."}
          />
          <AdminSelect
            id="dish-category"
            label="קטגוריה"
            value={draft.categoryId}
            onChange={(event) => update("categoryId", event.target.value)}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </AdminSelect>
        </div>

        <AdminTextarea
          id="dish-description"
          label="תיאור"
          value={draft.description}
          onChange={(value) => update("description", value)}
          maxLength={300}
        />

        <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
          <AdminField
            id="dish-image"
            label="כתובת תמונה"
            value={draft.imageUrl}
            onChange={(event) => update("imageUrl", event.target.value)}
            placeholder="/images/dish-name.jpg"
            hint="נתיב לקובץ בתיקיית public או כתובת https מלאה."
            error={fieldErrors.imageUrl}
          />
          <AdminField
            id="dish-sort"
            label="סדר הצגה"
            type="number"
            min={0}
            max={999}
            value={draft.sortOrder}
            onChange={(event) =>
              update("sortOrder", Number(event.target.value) || 0)
            }
          />
        </div>

        {draft.imageUrl ? (
          <div className="bg-ink relative aspect-[4/3] w-full max-w-xs overflow-hidden rounded-xl">
            <DishImage
              src={draft.imageUrl}
              alt={draft.name || "תצוגה מקדימה"}
              sizes="320px"
            />
          </div>
        ) : null}

        <fieldset>
          <legend className="text-bone mb-2 text-sm font-bold">
            אפשרויות הגשה ומחירים
          </legend>
          {fieldErrors.variants ? (
            <p className="text-brand-text mb-2 text-[0.8rem]">
              {fieldErrors.variants}
            </p>
          ) : null}

          <ul className="space-y-2">
            {draft.variants.map((variant, index) => (
              <li
                key={index}
                className="border-bone/10 bg-coal/50 grid gap-2 rounded-xl border p-3 sm:grid-cols-[1fr_1fr_7rem_3rem]"
              >
                <AdminField
                  id={`variant-id-${index}`}
                  label="מזהה"
                  value={variant.id}
                  onChange={(event) =>
                    updateVariant(index, {
                      id: event.target.value.replace(/[^a-z0-9-]/gi, ""),
                    })
                  }
                  hint="באנגלית, ללא רווחים"
                />
                <AdminField
                  id={`variant-label-${index}`}
                  label="תיאור האפשרות"
                  value={variant.label}
                  onChange={(event) =>
                    updateVariant(index, { label: event.target.value })
                  }
                  placeholder="פיתה / בגט / מנה"
                />
                <AdminField
                  id={`variant-price-${index}`}
                  label="מחיר (₪)"
                  type="number"
                  min={0}
                  step="0.5"
                  value={variant.price}
                  onChange={(event) =>
                    updateVariant(index, {
                      price: Number(event.target.value) || 0,
                    })
                  }
                />
                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={draft.variants.length <= 1}
                    onClick={() =>
                      update(
                        "variants",
                        draft.variants.filter(
                          (_, position) => position !== index,
                        ),
                      )
                    }
                    aria-label="הסרת אפשרות"
                    className="text-ash hover:text-brand-text flex h-11 w-11 items-center justify-center rounded-full transition-colors disabled:opacity-30"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() =>
              update("variants", [
                ...draft.variants,
                { id: `option-${draft.variants.length + 1}`, label: "", price: 0 },
              ])
            }
            className="text-brand-text mt-3 inline-flex items-center gap-1.5 text-sm font-bold"
          >
            <PlusIcon className="h-4 w-4" />
            הוספת אפשרות
          </button>
        </fieldset>

        {optionGroups.length > 0 ? (
          <fieldset>
            <legend className="text-bone mb-2 text-sm font-bold">
              קבוצות אפשרויות משויכות
            </legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {optionGroups.map((group) => (
                <Toggle
                  key={group.id}
                  label={group.name}
                  description={group.options
                    .map((option) =>
                      option.price
                        ? `${option.label} ${option.price}₪`
                        : option.label,
                    )
                    .join(" · ")}
                  checked={draft.optionGroupIds.includes(group.id)}
                  onChange={(checked) =>
                    update(
                      "optionGroupIds",
                      checked
                        ? [...draft.optionGroupIds, group.id]
                        : draft.optionGroupIds.filter((id) => id !== group.id),
                    )
                  }
                />
              ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset>
          <legend className="text-bone mb-2 text-sm font-bold">תגיות</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {BADGES.map((badge) => (
              <Toggle
                key={badge.value}
                label={badge.label}
                checked={draft.badges.includes(badge.value)}
                onChange={(checked) =>
                  update(
                    "badges",
                    checked
                      ? [...draft.badges, badge.value]
                      : draft.badges.filter((item) => item !== badge.value),
                  )
                }
              />
            ))}
          </div>
        </fieldset>

        <Toggle
          label="המנה פעילה באתר"
          description="כשמושבתת, המנה לא מופיעה בתפריט ולא ניתן להוסיף אותה לסל."
          checked={draft.isAvailable}
          onChange={(checked) => update("isAvailable", checked)}
        />

        <div className="border-bone/12 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <p className="text-ash text-[0.85rem]">
            מחיר מוצג בתפריט:{" "}
            <Price
              amount={Math.min(
                ...draft.variants.map((variant) => Number(variant.price) || 0),
              )}
              className="text-bone"
            />
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              ביטול
            </Button>
            <Button type="button" onClick={onSave} disabled={isPending}>
              {isPending ? "שומר…" : "שמירה"}
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
