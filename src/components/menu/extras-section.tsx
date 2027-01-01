"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";

import { DishImage } from "@/components/menu/dish-image";
import { useMenu } from "@/components/menu/menu-provider";
import { SectionMark } from "@/components/ui/brush";
import { PlusIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { Smoke } from "@/components/ui/smoke";
import { dishFromPrice } from "@/lib/pricing";
import { storeCategoryPath } from "@/lib/seo-routes";
import type { Category, Dish } from "@/lib/types";

/** Sides and drinks as big photo tiles; each opens the same dish dialog. */
export function ExtrasSection({
  categories,
  dishes,
}: {
  categories: Category[];
  dishes: Dish[];
}) {
  const reduceMotion = useReducedMotion();
  if (dishes.length === 0) return null;

  return (
    <section
      id="extras"
      aria-labelledby="extras-heading"
      className="surface-stone bg-grain relative isolate scroll-mt-24 overflow-hidden py-16 sm:py-24"
    >
      <Smoke className="-z-10" intensity={0.3} layers={1} />

      <div className="section-shell relative">
        <motion.div
          className="mb-10"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <SectionMark label="בצד" />
          <h2 id="extras-heading" className="section-title">
            תוספות ושתייה
          </h2>
        </motion.div>

        <div className="space-y-14">
          {categories.map((category) => {
            const items = dishes.filter((dish) => dish.categoryId === category.id);
            if (items.length === 0) return null;

            return (
              <div key={category.id} id={`category-${category.id}`} className="scroll-mt-28">
                <div className="mb-6 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h3 className="display-title text-3xl sm:text-4xl">
                    {storeCategoryPath(category.id) ? (
                      <Link
                        href={storeCategoryPath(category.id) ?? "/menu"}
                        className="hover:text-brand-text underline-offset-8 hover:underline"
                      >
                        {category.name}
                      </Link>
                    ) : (
                      category.name
                    )}
                  </h3>
                  {category.tagline ? (
                    <p className="text-gold pb-1 font-semibold">{category.tagline}</p>
                  ) : null}
                </div>

                <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
                  {items.map((dish, index) => (
                    <ExtraTile key={dish.id} dish={dish} index={index} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ExtraTile({ dish, index }: { dish: Dish; index: number }) {
  const { openDish } = useMenu();
  const reduceMotion = useReducedMotion();

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 22, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.5, delay: (index % 5) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <button
        type="button"
        disabled={!dish.isAvailable}
        onClick={() => openDish({ dishId: dish.id })}
        aria-label={dish.isAvailable ? `${dish.name} — הוספה להזמנה` : `${dish.name} — אזל כרגע`}
        className="card-surface group hover:border-brand/50 relative block w-full overflow-hidden text-start transition-[border-color,transform] duration-300 hover:-translate-y-1 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 motion-reduce:hover:translate-y-0"
      >
        <div className="relative aspect-square overflow-hidden">
          <div className="absolute inset-0 transition-transform duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.08] motion-reduce:transform-none">
            <DishImage
              src={dish.imageUrl}
              label={dish.name}
              alt={dish.name}
              sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
            />
          </div>
          <div aria-hidden="true" className="from-coal via-coal/10 absolute inset-0 bg-gradient-to-t to-transparent" />
          <span className="bg-brand-dark text-bone absolute end-2.5 top-2.5 flex h-11 w-11 items-center justify-center rounded-full shadow-[0_10px_24px_-8px_rgba(245,30,50,0.9)] transition-transform group-hover:scale-110">
            <PlusIcon className="h-5 w-5" />
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 py-3.5">
          <span className="text-bone font-display truncate text-lg leading-tight">{dish.name}</span>
          {dish.isAvailable && dishFromPrice(dish.variants) > 0 ? (
            <span className="price-pill !px-3 !py-1"><Price amount={dishFromPrice(dish.variants)} className="text-bone" /></span>
          ) : (
            <span className="text-ash text-sm font-bold">אזל כרגע</span>
          )}
        </div>
      </button>
    </motion.li>
  );
}
