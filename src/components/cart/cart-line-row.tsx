"use client";

import { motion, useReducedMotion } from "motion/react";

import { useCart } from "@/components/cart/cart-provider";
import type { PricedLine } from "@/components/cart/use-priced-cart";
import { DishImage } from "@/components/menu/dish-image";
import { useMenu } from "@/components/menu/menu-provider";
import { EditIcon, MinusIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { describeLine, lineTotal } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/** Everything the guest chose for one line, as short readable rows. */
export function LineDetails({
  line,
  className,
}: {
  line: PricedLine["line"];
  className?: string;
}) {
  const description = describeLine(line);
  return (
    <dl className={cn("text-[0.82rem] leading-snug", className)}>
      <div className="flex gap-1.5">
        <dt className="sr-only">לחם</dt>
        <dd className="text-ash">{line.variantLabel}</dd>
      </div>
      {description.additions.length > 0 ? (
        <div className="flex gap-1.5">
          <dt className="text-ash/70 shrink-0">עם:</dt>
          <dd className="text-bone/90">{description.additions.join(", ")}</dd>
        </div>
      ) : null}
      {description.removals.length > 0 ? (
        <div className="flex gap-1.5">
          <dt className="sr-only">הסרות</dt>
          <dd className="text-brand/90">{description.removals.join(", ")}</dd>
        </div>
      ) : null}
      {description.meal ? (
        <div className="flex gap-1.5">
          <dt className="sr-only">ארוחה</dt>
          <dd className="text-smoke-gold font-semibold">{description.meal}</dd>
        </div>
      ) : null}
      {line.note ? (
        <div className="flex gap-1.5">
          <dt className="text-ash/70 shrink-0">הערה:</dt>
          <dd className="text-bone/90">{line.note}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export function CartLineRow({
  item,
  compact = false,
}: {
  item: PricedLine;
  compact?: boolean;
}) {
  const { setQuantity, removeLine, lastAddedKey } = useCart();
  const { openDish } = useMenu();
  const reduceMotion = useReducedMotion();
  const { line, status } = item;
  const justAdded = lastAddedKey === line.key;
  const unavailable = status === "unavailable";

  return (
    <motion.li
      layout={!reduceMotion}
      initial={reduceMotion ? false : { opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, x: 24, height: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      data-testid="cart-line"
      className={cn(
        "border-bone/10 bg-ink/60 relative flex gap-3 overflow-hidden rounded-2xl border p-3 transition-colors",
        justAdded && "border-brand/70",
        unavailable && "border-brand/50 opacity-80",
      )}
    >
      <div className="bg-coal relative h-20 w-20 shrink-0 overflow-hidden rounded-xl">
        <DishImage src={line.imageUrl} alt={line.dishName} sizes="80px" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-bone text-lg leading-tight">
            {line.meal ? `${line.meal.name} ${line.dishName}` : line.dishName}
          </h3>
          <div className="-mt-1 flex shrink-0 items-center">
            {!unavailable ? (
              <button
                type="button"
                onClick={() => openDish({ dishId: line.dishId, editing: line })}
                aria-label={`עריכת ${line.dishName}`}
                className="text-ash hover:text-bone flex h-9 w-9 items-center justify-center rounded-full transition-colors"
              >
                <EditIcon className="h-4 w-4" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => removeLine(line.key)}
              aria-label={`הסרת ${line.dishName} מהסל`}
              className="text-ash hover:text-brand flex h-9 w-9 items-center justify-center rounded-full transition-colors"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        <LineDetails line={line} />

        {status === "price_changed" ? (
          <p className="text-smoke-gold text-[0.78rem] font-semibold">
            המחיר עודכן בתפריט: היה <Price amount={item.previousUnitPrice} />, עכשיו{" "}
            <Price amount={line.unitPrice} />
          </p>
        ) : null}
        {unavailable ? (
          <p role="alert" className="text-brand text-[0.8rem] font-semibold">
            {item.error ?? "המנה אינה זמינה כרגע"}. יש להסיר אותה כדי להמשיך.
          </p>
        ) : null}

        {!unavailable ? (
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="border-bone/15 flex items-center gap-0.5 rounded-full border p-0.5">
              <button
                type="button"
                onClick={() => setQuantity(line.key, line.quantity - 1)}
                aria-label={`הפחתת כמות של ${line.dishName}`}
                className="text-bone hover:bg-bone/10 flex h-9 w-9 items-center justify-center rounded-full"
              >
                <MinusIcon className="h-3.5 w-3.5" />
              </button>
              <span className="num text-bone w-6 text-center text-sm font-black">
                {line.quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity(line.key, line.quantity + 1)}
                disabled={line.quantity >= 50}
                aria-label={`הוספת כמות של ${line.dishName}`}
                className="text-bone hover:bg-bone/10 flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-35"
              >
                <PlusIcon className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="text-end">
              <Price
                amount={lineTotal(line)}
                className={cn("text-bone", compact ? "text-base" : "text-lg")}
              />
              {line.quantity > 1 ? (
                <p className="text-ash text-[0.72rem]">
                  <Price amount={line.unitPrice} /> ליחידה
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </motion.li>
  );
}
