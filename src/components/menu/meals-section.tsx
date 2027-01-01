"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";

import { useMenu } from "@/components/menu/menu-provider";
import { SectionMark } from "@/components/ui/brush";
import { PlusIcon } from "@/components/ui/icons";
import { Price } from "@/components/ui/price";
import { EmberLight, Smoke } from "@/components/ui/smoke";
import {
  defaultSelections,
  dishFromPrice,
  groupsFor,
  hasPriceRange,
  mealSavings,
  resolveSelections,
} from "@/lib/pricing";
import type { Dish, Meal } from "@/lib/types";

/**
 * Meal deals, built from the meal definitions in the admin. The price shown is
 * dish + meal with the default sides; a saving appears only when the real
 * menu prices produce one.
 */
export function MealsSection() {
  const { menu } = useMenu();
  const reduceMotion = useReducedMotion();
  const meals = menu.meals.filter((meal) => meal.isActive && meal.dishIds.length > 0);
  if (meals.length === 0) return null;

  return (
    <section
      id="meals"
      aria-labelledby="meals-heading"
      className="bg-grain relative isolate scroll-mt-24 overflow-hidden py-16 sm:py-24"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight />
        <Smoke intensity={0.45} layers={3} />
      </div>

      <div className="section-shell relative">
        <motion.div
          className="mb-10 max-w-2xl"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <SectionMark label="ארוחה מלאה" />
          <h2 id="meals-heading" className="section-title">
            ארוחות
          </h2>
          <p className="section-lead mt-4">
            בוחרים מנה, ואנחנו מוסיפים צ&apos;יפס ושתייה. אפשר לשדרג את השתייה בדרך.
          </p>
        </motion.div>

        {meals.map((meal) => (
          <MealRow key={meal.id} meal={meal} dishes={menu.dishes.filter((dish) => meal.dishIds.includes(dish.id))} />
        ))}
      </div>
    </section>
  );
}

function MealRow({ meal, dishes }: { meal: Meal; dishes: Dish[] }) {
  const { menu, openDish } = useMenu();
  const reduceMotion = useReducedMotion();

  const groups = groupsFor(menu, meal.optionGroupIds);
  const defaults = resolveSelections(groups, defaultSelections(groups), meal.name);
  const defaultOptions = defaults.ok ? defaults.options : [];
  const sidesCost = defaultOptions.reduce((sum, option) => sum + option.charge, 0);
  const savings = mealSavings(menu, meal, defaultOptions);
  const parts = defaultOptions.map((option) => option.label).join(" + ");

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-stretch">
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
        whileInView={{ opacity: 1, scale: 1 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="border-brand/50 relative min-h-80 overflow-hidden rounded-[2rem] border shadow-[0_0_0_6px_rgba(245,30,50,0.07),0_44px_90px_-44px_rgba(245,30,50,0.55)]"
      >
        {meal.imageUrl ? (
          <div className="ken-burns absolute inset-0">
            <Image
              src={meal.imageUrl}
              alt={`${meal.name}: מנה, צ'יפס ושתייה`}
              fill
              sizes="(max-width: 1024px) 100vw, 55vw"
              className="object-cover"
            />
          </div>
        ) : null}
        <div aria-hidden="true" className="from-coal/90 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-5 sm:p-6">
          <div>
            <p className="display-title text-4xl sm:text-5xl">{meal.name}</p>
            {parts ? <p className="text-bone/85 mt-2 font-semibold">מנה + {parts}</p> : null}
          </div>
          <span className="price-pill">
            <span className="text-gold text-lg font-black">+</span>
            <Price amount={meal.price + sidesCost} className="text-bone text-2xl" />
          </span>
        </div>
        {savings > 0 ? (
          <span className="text-bone absolute top-4 start-4 rounded-full bg-[linear-gradient(135deg,#c40f22,#960b1b)] px-3.5 py-1.5 text-sm font-black shadow-[0_12px_26px_-10px_rgba(245,30,50,0.9)]">
            חוסכים <Price amount={savings} />
          </span>
        ) : null}
      </motion.div>

      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {dishes.map((dish, index) => (
          <motion.li
            key={dish.id}
            initial={reduceMotion ? false : { opacity: 0, x: -16 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.45, delay: (index % 6) * 0.05, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              type="button"
              onClick={() => openDish({ dishId: dish.id, mealId: meal.id })}
              className="card-surface group hover:border-brand/50 flex min-h-16 w-full items-center justify-between gap-3 !rounded-2xl px-4 py-3 text-start transition-[border-color,transform] active:scale-[0.98]"
              aria-label={`${meal.name} ${dish.name}`}
            >
              <span className="text-bone font-display text-xl">{dish.name}</span>
              <span className="flex shrink-0 items-center gap-2.5">
                <Price
                  amount={dishFromPrice(dish.variants) + meal.price + sidesCost}
                  prefix={hasPriceRange(dish.variants) ? "החל מ-" : undefined}
                  className="text-bone text-lg [&_.text-ash]:text-gold"
                />
                <span className="bg-brand-dark/15 text-brand-text group-hover:bg-brand-dark group-hover:text-bone flex h-9 w-9 items-center justify-center rounded-full transition-colors">
                  <PlusIcon className="h-4 w-4" />
                </span>
              </span>
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
