"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  deleteCategoryAction,
  saveCategoryAction,
  type ActionResult,
} from "@/app/actions/admin";
import { AdminField, Card, StatusMessage } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import type { Category, Dish } from "@/lib/types";

type Draft = Category & { isNew: boolean };

/** Menu categories (מנות / תוספות / שתייה / חדשות): name, tagline, order. */
export function CategoriesManager({
  categories,
  dishes,
}: {
  categories: Category[];
  dishes: Dish[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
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

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <div className="space-y-6">
      <StatusMessage state={state} />
      {draft ? (
        <Card
          title={draft.isNew ? "קטגוריה חדשה" : "עריכת קטגוריה"}
          description="השם והמשפט הקצר מוצגים באתר מעל המנות של הקטגוריה."
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                id="category-id"
                label="מזהה קטגוריה"
                value={draft.id}
                disabled={!draft.isNew}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    id: event.target.value.replace(/[^a-z0-9-]/gi, "").toLowerCase(),
                  })
                }
                hint="באנגלית, ללא רווחים. לא ניתן לשינוי לאחר יצירה."
                error={errors.id}
              />
              <AdminField
                id="category-name"
                label="שם הקטגוריה"
                value={draft.name}
                onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                error={errors.name}
              />
              <AdminField
                id="category-tagline"
                label="משפט קצר (לא חובה)"
                value={draft.tagline ?? ""}
                onChange={(event) =>
                  setDraft({ ...draft, tagline: event.target.value || null })
                }
                error={errors.tagline}
              />
              <AdminField
                id="category-order"
                label="סדר תצוגה"
                type="number"
                min={0}
                max={999}
                value={draft.sortOrder}
                onChange={(event) =>
                  setDraft({ ...draft, sortOrder: Number(event.target.value) || 0 })
                }
                hint="מספר קטן יותר מוצג קודם."
                error={errors.sortOrder}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDraft(null);
                  setState(null);
                }}
              >
                ביטול
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={() =>
                  run(
                    () =>
                      saveCategoryAction({
                        id: draft.id,
                        name: draft.name,
                        tagline: draft.tagline,
                        sortOrder: draft.sortOrder,
                      }),
                    () => setDraft(null),
                  )
                }
              >
                {isPending ? "שומר…" : "שמירה"}
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          title="קטגוריות"
          description="מנות, תוספות בצד, שתייה וכל קטגוריה חדשה — שם, משפט קצר וסדר תצוגה באתר."
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft({
                  id: "",
                  name: "",
                  tagline: null,
                  sortOrder: categories.length + 1,
                  isNew: true,
                });
              }}
            >
              <PlusIcon className="h-4 w-4" />
              קטגוריה חדשה
            </Button>
          }
        >
          <ul className="space-y-2">
            {categories.map((category) => {
              const count = dishes.filter(
                (dish) => dish.categoryId === category.id,
              ).length;
              return (
                <li
                  key={category.id}
                  className="border-bone/10 bg-coal/50 flex flex-wrap items-center gap-3 rounded-2xl border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-bone font-bold">{category.name}</p>
                    <p className="text-ash truncate text-[0.8rem]">
                      <span className="num">{count}</span> פריטים
                      {category.tagline ? ` · ${category.tagline}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setState(null);
                        setDraft({ ...category, isNew: false });
                      }}
                      className="border-bone/20 text-bone hover:border-brand rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition-colors"
                    >
                      עריכה
                    </button>
                    <button
                      type="button"
                      disabled={isPending || count > 0}
                      title={
                        count > 0
                          ? "אי אפשר למחוק קטגוריה שיש בה מנות"
                          : undefined
                      }
                      onClick={() => {
                        if (window.confirm(`למחוק את הקטגוריה "${category.name}"?`)) {
                          run(() => deleteCategoryAction(category.id));
                        }
                      }}
                      aria-label={`מחיקת ${category.name}`}
                      className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-35"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
