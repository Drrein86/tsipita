"use client";

import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";

import { useMenu } from "@/components/menu/menu-provider";
import { BrushStroke, BrushUnderline, SectionMark } from "@/components/ui/brush";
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
      className="bg-grain relative isolate scroll-mt-24 overflow-hidden py-20 sm:py-28"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight />
        <Smoke intensity={0.45} layers={3} />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <motion.div
          className="mb-12 max-w-2xl"
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <SectionMark label="Combo" />
          <h2
            id="meals-heading"
            className="font-rough text-bone relative inline-block text-[clamp(2.4rem,7vw,4.5rem)] leading-none"
          >
            ארוחות
            <BrushUnderline className="text-brand absolute -bottom-3 start-0 h-4 w-[120%]" />
          </h2>
          <p className="text-ash mt-6 text-lg">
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
        className="border-brand/70 relative min-h-72 overflow-hidden rounded-[var(--radius-card)] border-2 shadow-[0_0_0_6px_rgba(245,30,50,0.08),0_40px_80px_-40px_rgba(245,30,50,0.45)]"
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
            <p className="font-rough text-bone text-4xl leading-none sm:text-5xl">{meal.name}</p>
            {parts ? <p className="text-bone/85 mt-2 font-semibold">מנה + {parts}</p> : null}
          </div>
          <span className="relative px-4 py-1.5">
            <BrushStroke className="text-brand absolute inset-0 h-full w-full" />
            <span className="text-bone relative text-lg font-black">
              + <Price amount={meal.price + sidesCost} className="text-2xl" />
            </span>
          </span>
        </div>
        {savings > 0 ? (
          <span className="bg-brand text-bone absolute top-4 start-4 -rotate-3 rounded-sm px-3 py-1.5 text-sm font-black">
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
              className="group border-bone/12 bg-coal/70 hover:border-brand flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-start transition-[border-color,background-color,transform] active:scale-[0.98]"
              aria-label={`${meal.name} ${dish.name}`}
            >
              <span className="text-bone font-display text-lg">{dish.name}</span>
              <Price
                amount={dishFromPrice(dish.variants) + meal.price + sidesCost}
                prefix={hasPriceRange(dish.variants) ? "החל מ-" : undefined}
                className="text-bone group-hover:text-brand shrink-0 text-lg transition-colors"
              />
            </button>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
