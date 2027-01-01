"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  deleteMealAction,
  saveMealAction,
  type ActionResult,
} from "@/app/actions/admin";
import {
  AdminField,
  AdminTextarea,
  Card,
  StatusMessage,
  Toggle,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import type { Dish, Meal, OptionGroup } from "@/lib/types";

type Draft = Meal & { isNew: boolean };

function emptyMeal(): Draft {
  return {
    id: "",
    name: "ארוחה",
    description: "המנה, צ'יפס ושתייה.",
    price: 0,
    imageUrl: "/images/combo-meal.jpg",
    optionGroupIds: [],
    dishIds: [],
    isActive: true,
    isNew: true,
  };
}

export function MealsManager({
  meals,
  dishes,
  optionGroups,
}: {
  meals: Meal[];
  dishes: Dish[];
  optionGroups: OptionGroup[];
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
        <Card title={draft.isNew ? "ארוחה חדשה" : "עריכת ארוחה"}>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                id="meal-id"
                label="מזהה"
                value={draft.id}
                disabled={!draft.isNew}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    id: event.target.value.replace(/[^a-z0-9-]/gi, ""),
                  })
                }
                error={errors.id}
              />
              <AdminField
                id="meal-name"
                label="שם הארוחה"
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                error={errors.name}
              />
            </div>

            <AdminTextarea
              id="meal-description"
              label="תיאור"
              value={draft.description ?? ""}
              onChange={(value) =>
                setDraft({ ...draft, description: value || null })
              }
              maxLength={160}
            />

            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <AdminField
                id="meal-image"
                label="כתובת תמונה"
                value={draft.imageUrl ?? ""}
                onChange={(event) =>
                  setDraft({ ...draft, imageUrl: event.target.value || null })
                }
                error={errors.imageUrl}
              />
              <AdminField
                id="meal-price"
                label="תוספת מחיר (₪)"
                type="number"
                min={0}
                step="1"
                value={draft.price}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    price: Number(event.target.value) || 0,
                  })
                }
                hint="נוסף למחיר המנה"
                error={errors.price}
              />
            </div>

            <fieldset>
              <legend className="text-bone mb-2 text-sm font-bold">
                ממה הארוחה מורכבת
              </legend>
              {errors.optionGroupIds ? (
                <p className="text-brand-text mb-2 text-[0.8rem]">
                  {errors.optionGroupIds}
                </p>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-2">
                {optionGroups.map((group) => (
                  <Toggle
                    key={group.id}
                    label={group.name}
                    description={group.options
                      .map((option) => option.label)
                      .join(" · ")}
                    checked={draft.optionGroupIds.includes(group.id)}
                    onChange={(checked) =>
                      setDraft({
                        ...draft,
                        optionGroupIds: checked
                          ? [...draft.optionGroupIds, group.id]
                          : draft.optionGroupIds.filter((id) => id !== group.id),
                      })
                    }
                  />
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-bone mb-2 text-sm font-bold">
                מנות שאפשר להזמין כארוחה
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {dishes.map((dish) => (
                  <Toggle
                    key={dish.id}
                    label={dish.name}
                    checked={draft.dishIds.includes(dish.id)}
                    onChange={(checked) =>
                      setDraft({
                        ...draft,
                        dishIds: checked
                          ? [...draft.dishIds, dish.id]
                          : draft.dishIds.filter((id) => id !== dish.id),
                      })
                    }
                  />
                ))}
              </div>
            </fieldset>

            <Toggle
              label="הארוחה פעילה באתר"
              checked={draft.isActive}
              onChange={(checked) => setDraft({ ...draft, isActive: checked })}
            />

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
                      saveMealAction({
                        ...draft,
                        price: Number(draft.price) || 0,
                        imageUrl: draft.imageUrl ?? "",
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
          title="ארוחות"
          description="מחיר הארוחה מתווסף למנה. חיסכון מוצג רק אם רכיבי הארוחה משויכים למנות אמיתיות."
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft(emptyMeal());
              }}
            >
              <PlusIcon className="h-4 w-4" />
              ארוחה חדשה
            </Button>
          }
        >
          {meals.length === 0 ? (
            <p className="text-ash">עוד אין ארוחות.</p>
          ) : (
            <ul className="space-y-2">
              {meals.map((meal) => (
                <li
                  key={meal.id}
                  className="border-bone/10 bg-coal/50 flex flex-wrap items-center gap-3 rounded-2xl border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-bone font-bold">{meal.name}</p>
                    <p className="text-ash text-[0.8rem]">
                      + <Price amount={meal.price} /> · {meal.dishIds.length} מנות
                      {meal.isActive ? "" : " · מושבתת"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setState(null);
                        setDraft({ ...meal, isNew: false });
                      }}
                      className="border-bone/20 text-bone hover:border-brand rounded-full border px-3 py-1.5 text-[0.78rem] font-bold"
                    >
                      עריכה
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm(`למחוק את "${meal.name}"?`)) {
                          run(() => deleteMealAction(meal.id));
                        }
                      }}
                      aria-label={`מחיקת ${meal.name}`}
                      className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
