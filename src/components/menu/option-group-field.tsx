"use client";

import { CheckIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { isSingleChoice } from "@/lib/pricing";
import type { OptionGroup, OptionItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** optionId → quantity, for one group. */
export type Picks = Record<string, Record<string, number>>;
type GroupPicks = Record<string, number>;

function PriceTag({ option, active }: { option: OptionItem; active: boolean }) {
  if (option.price > 0) {
    return (
      <Price
        amount={option.price}
        prefix="+"
        className={cn("shrink-0 text-[0.95rem]", active ? "text-gold" : "text-ash")}
      />
    );
  }
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-[0.75rem] font-bold",
        active ? "bg-gold/15 text-gold" : "bg-bone/[0.05] text-ash",
      )}
    >
      {option.included ? "כלול" : "ללא תוספת"}
    </span>
  );
}

/**
 * Renders one option group from its definition alone: a radio list when only
 * one pick is allowed, removable chips for included ingredients, and rows with
 * a quantity stepper for paid extras that can be doubled.
 */
export function OptionGroupField({
  group,
  picks,
  error,
  onChange,
}: {
  group: OptionGroup;
  picks: GroupPicks;
  error?: string;
  onChange: (picks: GroupPicks) => void;
}) {
  const single = isSingleChoice(group);
  const chosenCount = Object.values(picks).filter((quantity) => quantity > 0).length;
  const atLimit = group.maxSelect !== null && chosenCount >= group.maxSelect;
  const options = group.options.filter((option) => option.isAvailable);
  if (options.length === 0) return null;

  const included = single ? [] : options.filter((option) => option.included);
  const extras = single ? options : options.filter((option) => !option.included);

  function set(optionId: string, quantity: number) {
    const next = { ...picks };
    if (quantity <= 0) delete next[optionId];
    else next[optionId] = quantity;
    onChange(next);
  }

  const hint =
    group.maxSelect && group.maxSelect > 1
      ? `עד ${group.maxSelect}`
      : group.minSelect > 1
        ? `לפחות ${group.minSelect}`
        : null;

  return (
    <fieldset
      data-group={group.id}
      aria-describedby={error ? `${group.id}-error` : undefined}
      className="card-surface !rounded-3xl p-4 sm:p-5"
    >
      <legend className="float-start mb-3 flex w-full flex-wrap items-center gap-2">
        <span className="font-display text-bone text-[1.35rem] leading-tight">
          {group.name}
        </span>
        {group.minSelect > 0 ? (
          <span className="bg-brand-dark text-bone rounded-full px-2.5 py-1 text-[0.7rem] font-black">
            חובה
          </span>
        ) : (
          <span className="border-bone/15 text-ash rounded-full border px-2.5 py-1 text-[0.7rem] font-bold">
            לא חובה
          </span>
        )}
        {hint ? <span className="text-ash text-[0.8rem] font-semibold">· {hint}</span> : null}
      </legend>
      {group.description ? (
        <p className="text-ash clear-both -mt-1 mb-3 text-[0.88rem]">{group.description}</p>
      ) : (
        <span className="clear-both block" />
      )}

      {included.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {included.map((option) => {
            const on = (picks[option.id] ?? 0) > 0;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={on}
                aria-label={on ? `${option.label} — כלול במנה, לחיצה להסרה` : `${option.label} — לא כלול, לחיצה להוספה`}
                onClick={() => set(option.id, on ? 0 : 1)}
                className={cn(
                  "flex min-h-11 items-center gap-2 rounded-full border px-4 text-[0.95rem] font-bold transition-[background-color,border-color,color,transform] duration-200 active:scale-[0.96]",
                  on
                    ? "border-brand/70 bg-brand-dark/15 text-bone shadow-[inset_0_1px_0_rgba(248,242,231,0.1)]"
                    : "border-bone/20 border-dashed text-ash hover:border-gold/50 hover:text-bone",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                    on ? "bg-brand-dark text-bone" : "bg-bone/[0.06] text-ash",
                  )}
                >
                  {on ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : (
                    <PlusIcon className="h-3.5 w-3.5" />
                  )}
                </span>
                {on ? `עם ${option.label}` : option.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {extras.length > 0 ? (
        <div
          role={single ? "radiogroup" : undefined}
          aria-label={single ? group.name : undefined}
          className="grid gap-2"
        >
          {extras.map((option) => {
            const quantity = picks[option.id] ?? 0;
            const active = quantity > 0;
            const blocked = !active && atLimit && !single;

            return (
              <div
                key={option.id}
                className={cn(
                  "flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-4 py-2 transition-[border-color,background-color,box-shadow] duration-200",
                  active
                    ? "border-brand/80 bg-[linear-gradient(135deg,rgba(245,30,50,0.16),rgba(205,169,110,0.07))] shadow-[inset_0_1px_0_rgba(248,242,231,0.08)]"
                    : "border-bone/12 bg-bone/[0.025] hover:border-bone/30",
                  blocked && "opacity-45",
                  error && !active && "border-brand/50",
                )}
              >
                <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 self-stretch py-2">
                  <input
                    type={single ? "radio" : "checkbox"}
                    name={single ? `group-${group.id}` : undefined}
                    checked={active}
                    disabled={blocked}
                    onChange={() => {
                      if (single) onChange({ [option.id]: 1 });
                      else set(option.id, active ? 0 : 1);
                    }}
                    className="accent-brand h-5 w-5 shrink-0"
                  />
                  <span className="text-bone truncate font-bold">{option.label}</span>
                  {active ? (
                    <span className="bg-brand-dark text-bone flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                      <CheckIcon className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </label>

                {active && option.maxQuantity > 1 ? (
                  <div className="border-bone/15 flex items-center gap-0.5 rounded-full border p-0.5">
                    <button
                      type="button"
                      onClick={() => set(option.id, quantity - 1)}
                      aria-label={`פחות ${option.label}`}
                      className="text-bone hover:bg-bone/10 flex h-11 w-11 items-center justify-center rounded-full"
                    >
                      <MinusIcon className="h-3.5 w-3.5" />
                    </button>
                    <span className="num text-bone w-5 text-center text-sm font-black">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => set(option.id, Math.min(option.maxQuantity, quantity + 1))}
                      disabled={quantity >= option.maxQuantity}
                      aria-label={`עוד ${option.label}`}
                      className="text-bone hover:bg-bone/10 flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-35"
                    >
                      <PlusIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : null}

                <PriceTag option={option} active={active} />
              </div>
            );
          })}
        </div>
      ) : null}

      {error ? (
        <p id={`${group.id}-error`} role="alert" className="text-brand-text mt-2 text-[0.85rem] font-semibold">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
