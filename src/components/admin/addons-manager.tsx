"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  deleteOptionGroupAction,
  saveOptionGroupAction,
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
import type { Dish, OptionGroup, OptionItem } from "@/lib/types";

type Draft = OptionGroup & { isNew: boolean };

function emptyOption(): OptionItem {
  return {
    id: "",
    label: "",
    price: 0,
    included: false,
    maxQuantity: 1,
    isAvailable: true,
    referenceDishId: null,
  };
}

function emptyGroup(): Draft {
  return {
    id: "",
    name: "",
    description: null,
    minSelect: 0,
    maxSelect: null,
    options: [emptyOption()],
    isNew: true,
  };
}

export function AddonsManager({
  groups,
  dishes,
  initialGroup = "all",
}: {
  groups: OptionGroup[];
  dishes: Dish[];
  initialGroup?: string;
}) {
  const router = useRouter();
  const [groupFilter, setGroupFilter] = useState(
    groups.some((group) => group.id === initialGroup) ? initialGroup : "all",
  );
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

  function updateOption(index: number, patch: Partial<OptionItem>) {
    if (!draft) return;
    setDraft({
      ...draft,
      options: draft.options.map((option, position) =>
        position === index ? { ...option, ...patch } : option,
      ),
    });
  }

  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <div className="space-y-6">
      <StatusMessage state={state} />

      {draft ? (
        <Card
          title={draft.isNew ? "קבוצת אפשרויות חדשה" : "עריכת קבוצת אפשרויות"}
          description="ירקות, רטבים, חריף, תוספות בתשלום או רכיבי ארוחה — אותה קבוצה משמשת את כרטיס המנה, החלון והשרת."
        >
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                id="group-id"
                label="מזהה קבוצה"
                value={draft.id}
                disabled={!draft.isNew}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    id: event.target.value.replace(/[^a-z0-9-]/gi, ""),
                  })
                }
                hint="באנגלית, ללא רווחים. לא ניתן לשינוי לאחר יצירה."
                error={errors.id}
              />
              <AdminField
                id="group-name"
                label="שם הקבוצה"
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
                error={errors.name}
              />
            </div>

            <AdminTextarea
              id="group-description"
              label="הסבר קצר"
              value={draft.description ?? ""}
              onChange={(value) =>
                setDraft({ ...draft, description: value || null })
              }
              maxLength={160}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                id="group-min"
                label="מינימום בחירות"
                type="number"
                min={0}
                max={20}
                value={draft.minSelect}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    minSelect: Number(event.target.value) || 0,
                  })
                }
                hint="0 = הקבוצה לא חובה"
                error={errors.minSelect}
              />
              <AdminField
                id="group-max"
                label="מקסימום בחירות"
                type="number"
                min={1}
                max={20}
                value={draft.maxSelect ?? ""}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    maxSelect:
                      event.target.value === ""
                        ? null
                        : Number(event.target.value) || 1,
                  })
                }
                hint="1 = בחירה אחת (כמו רשימת רדיו). ריק = בלי הגבלה."
                error={errors.maxSelect}
              />
            </div>

            <fieldset>
              <legend className="text-bone mb-2 text-sm font-bold">
                אפשרויות
              </legend>
              {errors.options ? (
                <p className="text-brand-text mb-2 text-[0.8rem]">{errors.options}</p>
              ) : null}

              <ul className="space-y-3">
                {draft.options.map((option, index) => (
                  <li
                    key={index}
                    className="border-bone/10 bg-coal/50 space-y-3 rounded-xl border p-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_6rem_3rem]">
                      <AdminField
                        id={`option-id-${index}`}
                        label="מזהה"
                        value={option.id}
                        onChange={(event) =>
                          updateOption(index, {
                            id: event.target.value.replace(/[^a-z0-9-]/gi, ""),
                          })
                        }
                      />
                      <AdminField
                        id={`option-label-${index}`}
                        label="שם"
                        value={option.label}
                        onChange={(event) =>
                          updateOption(index, { label: event.target.value })
                        }
                      />
                      <AdminField
                        id={`option-price-${index}`}
                        label="מחיר (₪)"
                        type="number"
                        min={0}
                        step="0.5"
                        value={option.price}
                        onChange={(event) =>
                          updateOption(index, {
                            price: Number(event.target.value) || 0,
                          })
                        }
                      />
                      <div className="flex items-end">
                        <button
                          type="button"
                          disabled={draft.options.length <= 1}
                          onClick={() =>
                            setDraft({
                              ...draft,
                              options: draft.options.filter(
                                (_, position) => position !== index,
                              ),
                            })
                          }
                          aria-label="הסרת אפשרות"
                          className="text-ash hover:text-brand-text flex h-11 w-11 items-center justify-center rounded-full transition-colors disabled:opacity-30"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-3">
                      <Toggle
                        label="כלולה במחיר"
                        description="הלקוח יכול להוריד אותה. יחידה נוספת תחויב במחיר."
                        checked={option.included}
                        onChange={(checked) =>
                          updateOption(index, { included: checked })
                        }
                      />
                      <AdminField
                        id={`option-qty-${index}`}
                        label="כמות מקסימלית"
                        type="number"
                        min={1}
                        max={10}
                        value={option.maxQuantity}
                        onChange={(event) =>
                          updateOption(index, {
                            maxQuantity: Number(event.target.value) || 1,
                          })
                        }
                      />
                      <AdminField
                        id={`option-ref-${index}`}
                        label="מנה לייחוס חיסכון"
                        value={option.referenceDishId ?? ""}
                        onChange={(event) =>
                          updateOption(index, {
                            referenceDishId: event.target.value || null,
                          })
                        }
                        hint="מזהה מנה, רק לחישוב חיסכון בארוחה"
                        list="dish-ids"
                      />
                    </div>

                    <Toggle
                      label="זמינה"
                      checked={option.isAvailable}
                      onChange={(checked) =>
                        updateOption(index, { isAvailable: checked })
                      }
                    />
                  </li>
                ))}
              </ul>

              <datalist id="dish-ids">
                {dishes.map((dish) => (
                  <option key={dish.id} value={dish.id}>
                    {dish.name}
                  </option>
                ))}
              </datalist>

              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    options: [...draft.options, emptyOption()],
                  })
                }
                className="text-brand-text mt-3 inline-flex items-center gap-1.5 text-sm font-bold"
              >
                <PlusIcon className="h-4 w-4" />
                הוספת אפשרות
              </button>
            </fieldset>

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
                      saveOptionGroupAction({
                        ...draft,
                        minSelect: Number(draft.minSelect) || 0,
                        maxSelect: draft.maxSelect,
                        options: draft.options.map((option) => ({
                          ...option,
                          price: Number(option.price) || 0,
                          maxQuantity: Number(option.maxQuantity) || 1,
                          referenceDishId: option.referenceDishId || null,
                        })),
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
          title="קבוצות אפשרויות"
          description="משייכים קבוצה למנה או לארוחה. אין לקודד אפשרויות בכרטיס."
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft(emptyGroup());
              }}
            >
              <PlusIcon className="h-4 w-4" />
              קבוצה חדשה
            </Button>
          }
        >
          <div className="mb-4 flex flex-wrap gap-2">
            {[{ id: "all", name: "הכול" }, ...groups].map((group) => (
              <button
                key={group.id}
                type="button"
                onClick={() => setGroupFilter(group.id)}
                aria-pressed={groupFilter === group.id}
                className={
                  groupFilter === group.id
                    ? "bg-brand-dark text-bone min-h-11 rounded-full border border-transparent px-4 text-sm font-bold"
                    : "border-bone/20 text-ash hover:text-bone min-h-11 rounded-full border px-4 text-sm font-bold transition-colors"
                }
              >
                {group.name}
              </button>
            ))}
          </div>
          {groups.length === 0 ? (
            <p className="text-ash">עוד אין קבוצות.</p>
          ) : (
            <ul className="space-y-2">
              {groups
                .filter(
                  (group) => groupFilter === "all" || group.id === groupFilter,
                )
                .map((group) => (
                <li
                  key={group.id}
                  className="border-bone/10 bg-coal/50 flex flex-wrap items-center gap-3 rounded-2xl border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-bone font-bold">{group.name}</p>
                    <p className="text-ash truncate text-[0.8rem]">
                      {group.minSelect > 0 ? "חובה · " : "רשות · "}
                      {group.maxSelect === 1
                        ? "בחירה אחת · "
                        : group.maxSelect
                          ? `עד ${group.maxSelect} · `
                          : ""}
                      {group.options
                        .map((option) =>
                          option.price
                            ? `${option.label} ${option.price}₪`
                            : option.label,
                        )
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setState(null);
                        setDraft({ ...group, isNew: false });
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
                            `למחוק את "${group.name}"? היא תוסר גם מהמנות והארוחות.`,
                          )
                        ) {
                          run(() => deleteOptionGroupAction(group.id));
                        }
                      }}
                      aria-label={`מחיקת ${group.name}`}
                      className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full transition-colors"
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
