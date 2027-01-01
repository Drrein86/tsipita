"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

import { DishImage } from "@/components/menu/dish-image";
import { useMenu } from "@/components/menu/menu-provider";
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
  index = 0,
}: {
  dish: Dish;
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
      className="card-surface group hover:border-brand/45 relative flex flex-col overflow-hidden transition-[border-color,box-shadow,transform] duration-500 hover:-translate-y-1.5 hover:shadow-[inset_0_1px_0_rgba(248,242,231,0.1),0_44px_80px_-36px_rgba(245,30,50,0.4)] motion-reduce:hover:translate-y-0"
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
            label={dish.name}
            alt={dish.description ? `${dish.name}. ${dish.description}` : dish.name}
            // Grid: 1 col, 2 from 520px, 3 from lg, inside the 80rem shell
            // (padding 40/48/64px, gaps 16/20px) — see menu-section.
            sizes="(max-width: 519px) calc(100vw - 40px), (max-width: 639px) calc(50vw - 28px), (max-width: 1023px) calc(50vw - 34px), (max-width: 1279px) calc(33.33vw - 35px), 392px"
          />
        </div>
        {/* Studio light: a warm sweep that slides across on hover */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -translate-x-full bg-[linear-gradient(100deg,transparent_30%,rgba(255,220,190,0.12)_50%,transparent_70%)] transition-transform duration-[1100ms] ease-out group-hover:translate-x-full motion-reduce:hidden"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#12100e] via-transparent to-black/10"
        />

        {soldOut ? (
          <span className="glass-bar text-bone absolute top-3 end-3 rounded-full px-3 py-1.5 text-[0.78rem] font-black">
            אזל כרגע
          </span>
        ) : null}

        {dish.badges.length > 0 ? (
          <div className="absolute top-3 start-3 flex flex-wrap gap-1.5">
            {dish.badges.map((badge) => (
              <span
                key={badge}
                className="text-bone rounded-full bg-[linear-gradient(135deg,#c40f22,#960b1b)] px-3 py-1.5 text-[0.72rem] font-black shadow-[0_10px_22px_-8px_rgba(245,30,50,0.9)]"
              >
                {BADGE_LABELS[badge]}
              </span>
            ))}
          </div>
        ) : null}

        <span className="price-pill absolute end-3 bottom-3">
          <Price
            amount={fromPrice}
            prefix={ranged ? "החל מ-" : undefined}
            className="text-bone text-xl [&_.text-ash]:text-gold"
          />
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-5 pt-4">
        <h3 className="text-bone text-[1.55rem] leading-tight sm:text-[1.75rem]">
          {href ? (
            <Link href={href} className="hover:text-brand-text">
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
          <ul aria-label="אפשרויות" className="flex flex-wrap gap-1.5">
            {dish.variants.length > 1
              ? dish.variants.map((variant) => (
                  <li
                    key={variant.id}
                    className="border-bone/12 bg-bone/[0.04] text-ash rounded-full border px-2.5 py-1 text-[0.78rem] font-bold"
                  >
                    {variant.label} · ₪{variant.price}
                  </li>
                ))
              : null}
            {hasMeal ? (
              <li className="border-gold/35 bg-gold/10 text-gold rounded-full border px-2.5 py-1 text-[0.78rem] font-bold">
                אפשר כארוחה
              </li>
            ) : null}
          </ul>
        ) : null}

        {soldOut ? (
          <p className="border-bone/15 text-ash mt-auto flex h-12 w-full items-center justify-center rounded-full border border-dashed text-[0.95rem] font-bold">
            אזל זמנית — נחזור בקרוב
          </p>
        ) : (
          <button
            type="button"
            onClick={open}
            className="text-bone mt-auto flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#c40f22,#a80e1e_60%,#7d0a16)] text-base font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_16px_32px_-14px_rgba(245,30,50,0.85)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 active:scale-[0.97] motion-reduce:hover:translate-y-0"
          >
            <span className="bg-bone/20 flex h-6 w-6 items-center justify-center rounded-full">
              <PlusIcon className="h-3.5 w-3.5" />
            </span>
            הוספה להזמנה
          </button>
        )}
      </div>
    </motion.article>
  );
}
