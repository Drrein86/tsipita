"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

import { DishImage } from "@/components/menu/dish-image";
import { useMenu } from "@/components/menu/menu-provider";
import { BrushStroke } from "@/components/ui/brush";
import { PlusIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { dishFromPrice, hasPriceRange, mealsForDish } from "@/lib/pricing";
import { dishPath } from "@/lib/seo-routes";
import type { Dish, DishBadge } from "@/lib/types";
import { cn } from "@/lib/utils";

const BADGE_LABELS: Record<DishBadge, string> = {
  bestseller: "הכי נמכר",
  new: "חדש",
  signature: "המנה שלנו",
};

export function DishCard({
  dish,
  priority = false,
  index = 0,
}: {
  dish: Dish;
  priority?: boolean;
  /** Position in the grid, for a staggered entrance. */
  index?: number;
}) {
  const reduceMotion = useReducedMotion();
  const { menu, openDish } = useMenu();
  const fromPrice = dishFromPrice(dish.variants);
  const ranged = hasPriceRange(dish.variants);
  const hasMeal = mealsForDish(menu, dish.id).length > 0;
  const href = dishPath(dish);
  const soldOut = !dish.isAvailable;
  const open = () => {
    if (!soldOut) openDish({ dishId: dish.id });
  };

  return (
    <motion.article
      initial={reduceMotion ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.6, delay: (index % 3) * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className="group border-bone/10 bg-ink/80 hover:border-brand/50 relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border shadow-[0_30px_60px_-35px_rgba(0,0,0,0.95)] transition-[border-color,box-shadow,transform] duration-500 hover:-translate-y-1 hover:shadow-[0_40px_70px_-30px_rgba(245,30,50,0.35)] motion-reduce:hover:translate-y-0"
    >
      <button
        type="button"
        onClick={open}
        disabled={soldOut}
        aria-label={soldOut ? `${dish.name} — אזל כרגע` : `פרטים והתאמה — ${dish.name}`}
        className={cn("relative block aspect-[4/3] w-full overflow-hidden", soldOut && "cursor-not-allowed grayscale-[0.7]")}
      >
        <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07] motion-reduce:transform-none">
          <DishImage
            src={dish.imageUrl}
            alt={dish.description ? `${dish.name}. ${dish.description}` : dish.name}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            priority={priority}
          />
        </div>
        {/* Studio light: a warm sweep that slides across on hover */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -translate-x-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,220,190,0.12)_50%,transparent_70%)] transition-transform duration-[1100ms] ease-out group-hover:translate-x-full motion-reduce:hidden"
        />
        <div
          aria-hidden="true"
          className="from-ink via-ink/25 absolute inset-0 bg-gradient-to-t to-transparent"
        />

        {soldOut ? (
          <span className="bg-coal/90 text-bone border-bone/20 absolute top-3 end-3 rounded-sm border px-2.5 py-1 text-[0.75rem] font-black">
            אזל כרגע
          </span>
        ) : null}

        {dish.badges.length > 0 ? (
          <div className="absolute top-3 start-3 flex flex-wrap gap-1.5">
            {dish.badges.map((badge) => (
              <span
                key={badge}
                className="bg-brand text-bone -rotate-2 rounded-sm px-2.5 py-1 text-[0.7rem] font-black shadow-[0_6px_18px_-6px_rgba(245,30,50,0.9)]"
              >
                {BADGE_LABELS[badge]}
              </span>
            ))}
          </div>
        ) : null}

        <span className="absolute end-3 bottom-3 px-3 py-1">
          <BrushStroke className="text-brand absolute inset-0 h-full w-full" />
          <Price
            amount={fromPrice}
            prefix={ranged ? "החל מ-" : undefined}
            className="text-bone relative text-xl [&_.text-ash]:text-bone/85"
          />
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-4 pt-3 sm:p-5 sm:pt-3">
        <h3 className="text-bone text-[1.45rem] leading-tight sm:text-[1.7rem]">
          {href ? (
            <Link href={href} className="hover:text-brand">
              {dish.name}
            </Link>
          ) : (
            dish.name
          )}
        </h3>

        {dish.description ? (
          <p className="text-ash line-clamp-2 text-[0.92rem] leading-relaxed">
            {dish.description}
          </p>
        ) : null}

        {dish.variants.length > 1 || hasMeal ? (
          <p className="text-smoke-gold text-[0.8rem] font-semibold">
            {[
              dish.variants.length > 1
                ? dish.variants.map((variant) => variant.label).join(" · ")
                : null,
              hasMeal ? "אפשר כארוחה" : null,
            ]
              .filter(Boolean)
              .join(" | ")}
          </p>
        ) : null}

        {soldOut ? (
          <p className="border-bone/15 text-ash mt-auto flex h-12 w-full items-center justify-center rounded-full border text-[0.95rem] font-bold">
            אזל זמנית — נחזור בקרוב
          </p>
        ) : (
          <button
            type="button"
            onClick={open}
            className="bg-brand text-bone hover:bg-brand-dark mt-auto flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.98rem] font-bold shadow-[0_10px_24px_-12px_rgba(245,30,50,0.8)] transition-[background-color,transform] active:scale-[0.97]"
          >
            <PlusIcon className="h-4 w-4" />
            הוספה להזמנה
          </button>
        )}
      </div>
    </motion.article>
  );
}
