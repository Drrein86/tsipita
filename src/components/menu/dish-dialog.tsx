"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { DishImage } from "@/components/menu/dish-image";
import { useMenu, type DishDraft } from "@/components/menu/menu-provider";
import { OptionGroupField, type Picks } from "@/components/menu/option-group-field";
import { Button } from "@/components/ui/button";
import { CheckIcon, CloseIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import {
  MAX_LINE_QTY,
  NOTE_MAX,
  defaultSelections,
  describeLine,
  dishFromPrice,
  groupsFor,
  hasPriceRange,
  lineChoiceOf,
  mealSavings,
  mealsForDish,
  resolveLine,
  resolveSelections,
} from "@/lib/pricing";
import { radioGroupKeyDown } from "@/lib/radio-keys";
import type { CartLine, Dish, LineChoice, MenuData, OptionGroup, Selection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useScrollLock } from "@/lib/scroll-lock";
import { useFocusTrap } from "@/lib/focus-trap";

const EASE = [0.22, 1, 0.36, 1] as const;

function toPicks(selections: Selection[]): Picks {
  const picks: Picks = {};
  for (const { groupId, optionId, quantity } of selections) {
    picks[groupId] = { ...(picks[groupId] ?? {}), [optionId]: quantity };
  }
  return picks;
}

function toSelections(picks: Picks): Selection[] {
  return Object.entries(picks).flatMap(([groupId, options]) =>
    Object.entries(options)
      .filter(([, quantity]) => quantity > 0)
      .map(([optionId, quantity]) => ({ groupId, optionId, quantity })),
  );
}

/** Price of what's picked so far, before required choices are complete. */
function estimate(groups: OptionGroup[], picks: Picks): number {
  const relaxed = groups.map((group) => ({ ...group, minSelect: 0 }));
  const result = resolveSelections(relaxed, toSelections(picks), "");
  return result.ok ? result.options.reduce((sum, option) => sum + option.charge, 0) : 0;
}

export function DishDialog() {
  const { menu, request, closeDish } = useMenu();
  const dish = request
    ? menu.dishes.find((candidate) => candidate.id === request.dishId) ?? null
    : null;

  return (
    <AnimatePresence>
      {request && dish ? (
        <DishDialogContent
          key={`${dish.id}:${request.editing?.key ?? "new"}`}
          dish={dish}
          menu={menu}
          initialMealId={request.mealId ?? null}
          editing={request.editing ?? null}
          onClose={closeDish}
        />
      ) : null}
    </AnimatePresence>
  );
}

function initialState(
  dish: Dish,
  menu: MenuData,
  editing: CartLine | null,
  draft: DishDraft | undefined,
  initialMealId: string | null,
) {
  const meals = mealsForDish(menu, dish.id);
  const mealDefaults = Object.fromEntries(
    meals.map((meal) => [
      meal.id,
      toPicks(defaultSelections(groupsFor(menu, meal.optionGroupIds))),
    ]),
  ) as Record<string, Picks>;

  const source: DishDraft | null = editing
    ? lineChoiceOf(editing)
    : (draft ?? null);

  if (source) {
    const mealId =
      source.mealId && meals.some((meal) => meal.id === source.mealId)
        ? source.mealId
        : null;
    return {
      variantId: dish.variants.some((variant) => variant.id === source.variantId)
        ? source.variantId
        : null,
      picks: toPicks(source.selections),
      mealId,
      mealPicks: mealId
        ? { ...mealDefaults, [mealId]: toPicks(source.mealSelections) }
        : mealDefaults,
      note: source.note ?? "",
      quantity: source.quantity,
    };
  }

  return {
    variantId: dish.variants.length === 1 ? dish.variants[0].id : null,
    picks: toPicks(defaultSelections(groupsFor(menu, dish.optionGroupIds))),
    mealId:
      initialMealId && meals.some((meal) => meal.id === initialMealId)
        ? initialMealId
        : null,
    mealPicks: mealDefaults,
    note: "",
    quantity: 1,
  };
}

function DishDialogContent({
  dish,
  menu,
  initialMealId,
  editing,
  onClose,
}: {
  dish: Dish;
  menu: MenuData;
  initialMealId: string | null;
  editing: CartLine | null;
  onClose: () => void;
}) {
  const { addLine, replaceLine, openCart } = useCart();
  const { readDraft, saveDraft, clearDraft } = useMenu();
  const reduceMotion = useReducedMotion();
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  useScrollLock(true);
  useFocusTrap(panelRef);

  const [state, setState] = useState(() =>
    initialState(dish, menu, editing, readDraft(dish.id), initialMealId),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [added, setAdded] = useState(false);

  const dishGroups = useMemo(() => groupsFor(menu, dish.optionGroupIds), [menu, dish]);
  const meals = useMemo(() => mealsForDish(menu, dish.id), [menu, dish.id]);
  const meal = meals.find((item) => item.id === state.mealId) ?? null;
  const mealGroups = useMemo(
    () => (meal ? groupsFor(menu, meal.optionGroupIds) : []),
    [menu, meal],
  );
  const variant = dish.variants.find((item) => item.id === state.variantId) ?? null;
  const mealPicks = meal ? (state.mealPicks[meal.id] ?? {}) : {};

  const choice: LineChoice = {
    dishId: dish.id,
    variantId: state.variantId ?? "",
    selections: toSelections(state.picks),
    mealId: meal?.id ?? null,
    mealSelections: meal ? toSelections(mealPicks) : [],
    note: state.note,
    quantity: state.quantity,
  };

  const resolved = resolveLine(menu, choice);
  const line = resolved.ok ? resolved.line : null;

  const unitEstimate = line
    ? line.unitPrice
    : (variant?.price ?? dishFromPrice(dish.variants)) +
      estimate(dishGroups, state.picks) +
      (meal ? meal.price + estimate(mealGroups, mealPicks) : 0);
  const showFrom = !variant && hasPriceRange(dish.variants);
  const total = unitEstimate * state.quantity;

  const savings = line?.meal
    ? line.meal.savings
    : meal
      ? mealSavings(menu, meal, [])
      : 0;

  // Keep unfinished choices so closing the dialog doesn't throw them away.
  const finished = useRef(false);
  useEffect(() => {
    if (editing || finished.current) return;
    const { variantId, picks, mealId, mealPicks: byMeal, note, quantity } = state;
    saveDraft(dish.id, {
      variantId,
      selections: toSelections(picks),
      mealId,
      mealSelections: mealId ? toSelections(byMeal[mealId] ?? {}) : [],
      note,
      quantity,
    });
  }, [state, dish.id, editing, saveDraft]);

  // Escape closes only this dialog, even when the cart drawer is open below.
  // Once it is closing (exit animation), keys belong to whatever opened next.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || finished.current) return;
      event.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKeyDown, true);
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [onClose]);

  function update(patch: Partial<typeof state>) {
    setState((current) => ({ ...current, ...patch }));
  }

  function clearError(key: string) {
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function handleSubmit() {
    if (!resolved.ok) {
      const key = resolved.groupId ?? "general";
      setErrors({ [key]: resolved.error });
      const target = bodyRef.current?.querySelector<HTMLElement>(
        `[data-group="${key}"]`,
      );
      target?.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "center",
      });
      return;
    }

    finished.current = true;
    clearDraft(dish.id);
    if (editing) {
      replaceLine(editing.key, resolved.line);
      onClose();
      return;
    }
    addLine(resolved.line);
    setAdded(true);
    window.setTimeout(() => {
      onClose();
      openCart();
    }, 650);
  }

  const summary = line
    ? describeLine(line)
    : {
        with: dishGroups.flatMap((group) =>
          group.options
            .filter((option) => (state.picks[group.id]?.[option.id] ?? 0) > 0 && option.label !== "ללא חריף")
            .map((option) => option.label),
        ),
        meal: meal ? meal.name : null,
      };

  return (
    <motion.div
      className="fixed inset-0 z-[95] overscroll-contain"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Click-away surface — the labelled close button and Escape are the
          accessible ways out, so this stays out of the a11y tree. */}
      <div className="relative flex h-full items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="bg-coal/88 absolute inset-0 backdrop-blur-md"
      />

      <motion.div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={reduceMotion ? { opacity: 0 } : { y: 70, opacity: 0, scale: 0.985 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={reduceMotion ? { opacity: 0 } : { y: 50, opacity: 0, scale: 0.985 }}
        transition={{ duration: 0.42, ease: EASE }}
        className="relative z-10 flex max-h-full w-full flex-col overflow-hidden rounded-t-[2rem] sm:max-h-[calc(100dvh-2rem)] border border-bone/12 bg-[linear-gradient(180deg,#1c1713,#100d0b_38%)] shadow-[0_-24px_70px_-20px_rgba(0,0,0,0.95)] outline-none sm:max-w-xl sm:rounded-[2rem]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירה וחזרה לתפריט"
          className="glass-bar text-bone hover:!bg-brand-dark absolute top-3 end-3 z-10 flex h-11 w-11 items-center justify-center rounded-full transition-colors"
        >
          <CloseIcon className="h-5 w-5" />
        </button>

        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="relative aspect-[16/11] w-full shrink-0 overflow-hidden sm:aspect-[16/9]">
            <motion.div
              className="absolute inset-0"
              initial={reduceMotion ? false : { scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.2, ease: EASE }}
            >
              <DishImage
                src={dish.imageUrl}
                label={dish.name}
                alt={dish.name}
                sizes="(max-width: 640px) 100vw, 576px"
                priority
              />
            </motion.div>
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#141110] via-black/25 to-black/10"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-6">
              <div className="min-w-0">
                <p className="eyebrow mb-2">ציפיתה · כשר</p>
                <h2
                  id={titleId}
                  className="display-title text-[clamp(2.4rem,9vw,3.6rem)] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]"
                >
                  {dish.name}
                </h2>
              </div>
              <span className="price-pill shrink-0">
                <Price
                  amount={unitEstimate}
                  prefix={showFrom ? "החל מ-" : undefined}
                  className="text-bone text-2xl [&_.text-ash]:text-gold"
                />
              </span>
            </div>
          </div>

          <div className="space-y-4 px-4 pt-5 pb-6 sm:px-5">
            {dish.description ? (
              <p className="text-ash px-1 text-[1.05rem] leading-relaxed">{dish.description}</p>
            ) : null}

            {dish.variants.length > 1 ? (
              <fieldset data-group="variant" className="card-surface !rounded-3xl p-4 sm:p-5">
                <legend className="float-start mb-3 flex w-full items-center gap-2">
                  <span className="font-display text-bone text-[1.35rem] leading-tight">בחירת לחם</span>
                  <span className="bg-brand-dark text-bone rounded-full px-2.5 py-1 text-[0.7rem] font-black">
                    חובה
                  </span>
                </legend>
                <span className="clear-both block" />
                <div role="radiogroup" aria-label="בחירת לחם" className="grid gap-2 sm:grid-cols-2">
                  {dish.variants.map((option) => {
                    const active = option.id === state.variantId;
                    return (
                      <label
                        key={option.id}
                        className={cn(
                          "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.99]",
                          active
                            ? "border-brand/80 bg-[linear-gradient(135deg,rgba(245,30,50,0.18),rgba(205,169,110,0.08))] shadow-[inset_0_1px_0_rgba(248,242,231,0.1)]"
                            : "border-bone/12 bg-bone/[0.025] hover:border-bone/30",
                          errors.variant && !active && "border-brand/60",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name={`variant-${dish.id}`}
                            value={option.id}
                            checked={active}
                            onChange={() => {
                              update({ variantId: option.id });
                              clearError("variant");
                            }}
                            className="accent-brand h-5 w-5"
                          />
                          <span className="text-bone font-bold">{option.label}</span>
                          {active ? (
                            <span className="bg-brand-dark text-bone flex h-6 w-6 items-center justify-center rounded-full">
                              <CheckIcon className="h-3.5 w-3.5" />
                            </span>
                          ) : null}
                        </span>
                        <Price
                          amount={option.price}
                          className={active ? "text-gold" : "text-ash"}
                        />
                      </label>
                    );
                  })}
                </div>
                {errors.variant ? (
                  <p role="alert" className="text-brand-text mt-2 text-[0.85rem] font-semibold">
                    {errors.variant}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            {meals.length > 0 ? (
              <fieldset data-group="meal" className="card-surface !rounded-3xl p-4 sm:p-5">
                <legend className="font-display text-bone float-start mb-3 w-full text-[1.35rem] leading-tight">
                  איך להגיש?
                </legend>
                <span className="clear-both block" />
                <div role="radiogroup" aria-label="מנה או ארוחה" onKeyDown={radioGroupKeyDown} className="grid grid-cols-2 gap-2">
                  <MealOption
                    active={!meal}
                    title="מנה בלבד"
                    onSelect={() => update({ mealId: null })}
                  />
                  {meals.map((item) => (
                    <MealOption
                      key={item.id}
                      active={meal?.id === item.id}
                      title={item.name}
                      subtitle={item.description}
                      price={item.price}
                      imageUrl={item.imageUrl}
                      onSelect={() => update({ mealId: item.id })}
                    />
                  ))}
                </div>

                <AnimatePresence initial={false}>
                  {meal ? (
                    <motion.div
                      key={meal.id}
                      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <div className="border-brand/40 mt-3 space-y-4 rounded-3xl border bg-[linear-gradient(160deg,rgba(245,30,50,0.1),rgba(205,169,110,0.05))] p-3 sm:p-4">
                        {savings > 0 ? (
                          <p className="text-bone flex items-center gap-2 text-sm font-bold">
                            <span className="bg-brand-dark text-bone rounded-full px-3 py-1 text-[0.78rem]">
                              חוסכים <Price amount={savings} />
                            </span>
                            לעומת הזמנה בנפרד
                          </p>
                        ) : null}
                        {mealGroups.map((group) => (
                          <OptionGroupField
                            key={group.id}
                            group={group}
                            picks={mealPicks[group.id] ?? {}}
                            error={errors[group.id]}
                            onChange={(groupPicks) => {
                              clearError(group.id);
                              setState((current) => ({
                                ...current,
                                mealPicks: {
                                  ...current.mealPicks,
                                  [meal.id]: {
                                    ...(current.mealPicks[meal.id] ?? {}),
                                    [group.id]: groupPicks,
                                  },
                                },
                              }));
                            }}
                          />
                        ))}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </fieldset>
            ) : null}

            {dishGroups.map((group) => (
              <OptionGroupField
                key={group.id}
                group={group}
                picks={state.picks[group.id] ?? {}}
                error={errors[group.id]}
                onChange={(groupPicks) => {
                  clearError(group.id);
                  setState((current) => ({
                    ...current,
                    picks: { ...current.picks, [group.id]: groupPicks },
                  }));
                }}
              />
            ))}

            <div className="card-surface !rounded-3xl p-4 sm:p-5">
              <div className="mb-3 flex items-baseline justify-between">
                <label htmlFor={`note-${dish.id}`} className="font-display text-bone text-[1.35rem] leading-tight">
                  הערות למטבח
                </label>
                <span className="num text-ash text-[0.75rem]">
                  {state.note.length}/{NOTE_MAX}
                </span>
              </div>
              <textarea
                id={`note-${dish.id}`}
                value={state.note}
                maxLength={NOTE_MAX}
                onChange={(event) => update({ note: event.target.value.slice(0, NOTE_MAX) })}
                rows={2}
                placeholder="לדוגמה: בצל מטוגן, רוטב בצד"
                className="field-input resize-none !rounded-2xl"
              />
            </div>

            <section aria-label="סיכום המנה" className="card-surface !rounded-3xl p-4 sm:p-5">
              <h3 className="font-display text-bone mb-3 text-[1.35rem] leading-tight">
                סיכום <span className="text-gold text-base">· רק מה שעם</span>
              </h3>
              <dl className="text-[0.9rem] leading-relaxed">
                {dish.variants.length > 1 ? (
                  <SummaryRow label="לחם" value={variant?.label ?? "עוד לא נבחר"} muted={!variant} />
                ) : null}
                {summary?.with.length ? (
                  <SummaryRow label="עם" value={summary.with.join(", ")} />
                ) : null}
                {summary?.meal ? <SummaryRow label="ארוחה" value={summary.meal} /> : null}
                {state.note.trim() ? <SummaryRow label="הערה" value={state.note.trim()} /> : null}
                <SummaryRow label="כמות" value={String(state.quantity)} />
              </dl>
            </section>
          </div>
        </div>

        <div className="border-bone/10 z-10 shrink-0 border-t bg-[rgba(14,11,10,0.92)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          {errors.general ? (
            <p role="alert" className="text-brand-text mb-2 text-[0.85rem] font-semibold">
              {errors.general}
            </p>
          ) : null}
          <div className="flex items-center gap-3">
            <div className="border-bone/15 bg-bone/[0.04] flex h-14 items-center gap-1 rounded-full border px-1.5">
              <button
                type="button"
                onClick={() => update({ quantity: Math.max(1, state.quantity - 1) })}
                disabled={state.quantity <= 1}
                aria-label="הפחתת כמות"
                className="text-bone hover:bg-bone/10 flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-35"
              >
                <MinusIcon className="h-4 w-4" />
              </button>
              <span aria-live="polite" aria-label={`כמות ${state.quantity}`} className="num text-bone w-7 text-center text-lg font-black">
                {state.quantity}
              </span>
              <button
                type="button"
                onClick={() => update({ quantity: Math.min(MAX_LINE_QTY, state.quantity + 1) })}
                disabled={state.quantity >= MAX_LINE_QTY}
                aria-label="הוספת כמות"
                className="text-bone hover:bg-bone/10 flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-35"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>

            <Button
              type="button"
              size="lg"
              onClick={handleSubmit}
              disabled={added}
              data-testid="dish-submit"
              className="h-14 flex-1 px-4 text-lg"
            >
              {added ? (
                <>
                  <CheckIcon className="h-5 w-5" />
                  נוסף להזמנה
                </>
              ) : (
                <>
                  {editing ? "עדכון המנה" : "הוסף להזמנה"}
                  <span aria-hidden="true">—</span>
                  <motion.span
                    key={total}
                    initial={reduceMotion ? false : { scale: 0.8, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.25, ease: EASE }}
                  >
                    <Price amount={total} prefix={showFrom ? "החל מ-" : undefined} className="[&_.text-ash]:text-bone/80" />
                  </motion.span>
                </>
              )}
            </Button>
          </div>
        </div>
      </motion.div>
      </div>
    </motion.div>
  );
}

function SummaryRow({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="border-bone/[0.07] flex gap-3 border-b py-2 last:border-b-0">
      <dt className="text-gold w-16 shrink-0 font-bold">{label}</dt>
      <dd className={cn("min-w-0 flex-1", muted ? "text-ash/70" : "text-bone")}>{value}</dd>
    </div>
  );
}

function MealOption({
  active,
  title,
  subtitle,
  price,
  imageUrl,
  onSelect,
}: {
  active: boolean;
  title: string;
  subtitle?: string | null;
  price?: number;
  imageUrl?: string | null;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      tabIndex={active ? 0 : -1}
      onClick={onSelect}
      className={cn(
        "relative flex min-h-16 items-center gap-2.5 overflow-hidden rounded-2xl border px-3 py-3 text-start transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.98]",
        active
          ? "border-brand/80 bg-[linear-gradient(135deg,rgba(245,30,50,0.18),rgba(205,169,110,0.08))] shadow-[inset_0_1px_0_rgba(248,242,231,0.1)]"
          : "border-bone/12 bg-bone/[0.025] hover:border-bone/30",
      )}
    >
      {imageUrl ? (
        <span className="relative hidden h-12 w-12 shrink-0 overflow-hidden rounded-xl min-[420px]:block">
          <Image src={imageUrl} alt="" fill sizes="44px" className="object-cover" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="text-bone block font-bold">{title}</span>
        {subtitle ? (
          <span className="text-ash block truncate text-[0.75rem]">{subtitle}</span>
        ) : null}
      </span>
      {active ? (
        <span className="bg-brand-dark text-bone flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
          <CheckIcon className="h-3.5 w-3.5" />
        </span>
      ) : null}
      {price !== undefined ? (
        <Price amount={price} prefix="+" className={active ? "text-gold" : "text-ash"} />
      ) : null}
    </button>
  );
}
