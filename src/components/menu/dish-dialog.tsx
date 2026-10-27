"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useEffect, useId, useMemo, useRef, useState } from "react";

import { useCart } from "@/components/cart/cart-provider";
import { DishImage } from "@/components/menu/dish-image";
import { useMenu, type DishDraft } from "@/components/menu/menu-provider";
import { OptionGroupField, type Picks } from "@/components/menu/option-group-field";
import { BrushStroke } from "@/components/ui/brush";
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
import type { CartLine, Dish, LineChoice, MenuData, OptionGroup, Selection } from "@/lib/types";
import { cn } from "@/lib/utils";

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
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = previousOverflow;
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

  const summary = line ? describeLine(line) : null;

  return (
    <motion.div
      className="fixed inset-0 z-[95] overflow-y-auto overscroll-contain"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Click-away surface — the labelled close button and Escape are the
          accessible ways out, so this stays out of the a11y tree. */}
      <div className="relative flex min-h-full items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="bg-coal/85 absolute inset-0 backdrop-blur-sm"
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
        className="surface-stone border-bone/12 relative z-10 flex w-full flex-col rounded-t-[1.75rem] border shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.9)] outline-none sm:max-w-xl sm:rounded-[1.75rem]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירה וחזרה לתפריט"
          className="bg-coal/70 text-bone hover:bg-brand absolute top-3 end-3 z-10 flex h-11 w-11 items-center justify-center rounded-full backdrop-blur transition-colors"
        >
          <CloseIcon className="h-5 w-5" />
        </button>

        <div ref={bodyRef}>
          <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden">
            <motion.div
              className="absolute inset-0"
              initial={reduceMotion ? false : { scale: 1.08 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.2, ease: EASE }}
            >
              <DishImage
                src={dish.imageUrl}
                alt={dish.name}
                sizes="(max-width: 640px) 100vw, 576px"
                priority
              />
            </motion.div>
            <div
              aria-hidden="true"
              className="from-ink via-ink/30 absolute inset-0 bg-gradient-to-t to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
              <h2 id={titleId} className="font-rough text-bone text-5xl leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.8)]">
                {dish.name}
              </h2>
              <span className="relative shrink-0 px-3 py-1">
                <BrushStroke className="text-brand absolute inset-0 h-full w-full" />
                <Price
                  amount={showFrom ? dishFromPrice(dish.variants) : unitEstimate}
                  prefix={showFrom ? "החל מ-" : undefined}
                  className="text-bone relative text-2xl [&_.text-ash]:text-bone/80"
                />
              </span>
            </div>
          </div>

          <div className="space-y-7 px-5 pt-4 pb-6">
            {dish.description ? (
              <p className="text-ash leading-relaxed">{dish.description}</p>
            ) : null}

            {dish.variants.length > 1 ? (
              <fieldset data-group="variant">
                <legend className="mb-3 flex w-full items-center gap-2">
                  <span className="text-bone text-lg font-bold">בחירת לחם</span>
                  <span className="bg-brand/15 text-brand rounded-full px-2 py-0.5 text-[0.7rem] font-black">
                    חובה
                  </span>
                </legend>
                <div role="radiogroup" aria-label="בחירת לחם" className="grid gap-2 sm:grid-cols-2">
                  {dish.variants.map((option) => {
                    const active = option.id === state.variantId;
                    return (
                      <label
                        key={option.id}
                        className={cn(
                          "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-[border-color,background-color,transform] duration-200 active:scale-[0.99]",
                          active
                            ? "border-brand bg-brand/12"
                            : "border-bone/12 hover:border-bone/30",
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
                            className="accent-brand h-4 w-4"
                          />
                          <span className="text-bone font-semibold">{option.label}</span>
                        </span>
                        <Price
                          amount={option.price}
                          className={active ? "text-brand" : "text-ash"}
                        />
                      </label>
                    );
                  })}
                </div>
                {errors.variant ? (
                  <p role="alert" className="text-brand mt-2 text-[0.85rem] font-semibold">
                    {errors.variant}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            {meals.length > 0 ? (
              <fieldset data-group="meal">
                <legend className="text-bone mb-3 text-lg font-bold">איך להגיש?</legend>
                <div role="radiogroup" aria-label="מנה או ארוחה" className="grid grid-cols-2 gap-2">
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
                      <div className="border-brand/50 bg-brand/[0.06] mt-3 space-y-6 rounded-2xl border-2 p-4">
                        {savings > 0 ? (
                          <p className="text-bone flex items-center gap-2 text-sm font-bold">
                            <span className="bg-brand rounded-full px-2.5 py-1 text-[0.75rem]">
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

            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor={`note-${dish.id}`} className="text-bone text-lg font-bold">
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
                placeholder="לדוגמה: בלי בצל, רוטב בצד"
                className="border-bone/12 bg-coal/60 text-bone placeholder:text-ash/60 focus:border-brand w-full resize-none rounded-xl border px-4 py-3 text-base outline-none transition-colors"
              />
            </div>

            <section aria-label="סיכום המנה" className="border-bone/12 bg-coal/40 rounded-2xl border p-4">
              <h3 className="text-bone mb-2 text-lg">סיכום</h3>
              <dl className="text-[0.9rem] leading-relaxed">
                <SummaryRow label="לחם" value={variant?.label ?? "עוד לא נבחר"} muted={!variant} />
                {summary?.additions.length ? (
                  <SummaryRow label="תוספות" value={summary.additions.join(", ")} />
                ) : null}
                {summary?.removals.length ? (
                  <SummaryRow label="הסרות" value={summary.removals.join(", ")} />
                ) : null}
                {summary?.meal ? <SummaryRow label="ארוחה" value={summary.meal} /> : null}
                {state.note.trim() ? <SummaryRow label="הערה" value={state.note.trim()} /> : null}
                <SummaryRow label="כמות" value={String(state.quantity)} />
              </dl>
            </section>
          </div>
        </div>

        <div className="border-bone/10 bg-coal/95 sticky bottom-0 z-10 border-t p-4 backdrop-blur">
          {errors.general ? (
            <p role="alert" className="text-brand mb-2 text-[0.85rem] font-semibold">
              {errors.general}
            </p>
          ) : null}
          <div className="flex items-center gap-3">
            <div className="border-bone/15 flex h-14 items-center gap-1 rounded-full border px-1.5">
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
              className="h-14 flex-1 px-4"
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
    <div className="flex gap-3 py-0.5">
      <dt className="text-ash w-16 shrink-0">{label}</dt>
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
      onClick={onSelect}
      className={cn(
        "relative flex min-h-16 items-center gap-3 overflow-hidden rounded-xl border px-3 py-2.5 text-start transition-[border-color,background-color,transform] duration-200 active:scale-[0.98]",
        active ? "border-brand bg-brand/12" : "border-bone/12 hover:border-bone/30",
      )}
    >
      {imageUrl ? (
        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg">
          <Image src={imageUrl} alt="" fill sizes="44px" className="object-cover" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="text-bone block font-bold">{title}</span>
        {subtitle ? (
          <span className="text-ash block truncate text-[0.75rem]">{subtitle}</span>
        ) : null}
      </span>
      {price !== undefined ? (
        <Price amount={price} prefix="+" className={active ? "text-brand" : "text-ash"} />
      ) : null}
    </button>
  );
}
