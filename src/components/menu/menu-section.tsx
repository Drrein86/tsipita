"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { DishCard } from "@/components/menu/dish-card";
import { BrushUnderline, SectionMark } from "@/components/ui/brush";
import { EmberLight, Smoke } from "@/components/ui/smoke";
import { categoryLinksFor, categoryPublicPath, storeCategoryPath } from "@/lib/seo-routes";
import type { MenuData } from "@/lib/types";
import { cn } from "@/lib/utils";

export function MenuSection({
  menu,
  heading = "התפריט",
  subheading,
  id = "menu",
  /** Shows every category at once instead of filtering by tab. */
  showAllCategories = false,
  /** Off when the page already carries its own title. */
  showHeading = true,
}: {
  menu: Pick<MenuData, "categories" | "dishes">;
  heading?: string;
  subheading?: string;
  id?: string;
  showAllCategories?: boolean;
  showHeading?: boolean;
}) {
  const [activeCategory, setActiveCategory] = useState(
    menu.categories[0]?.id ?? "",
  );
  const reduceMotion = useReducedMotion();

  const visibleCategories = showAllCategories
    ? menu.categories
    : menu.categories.filter((category) => category.id === activeCategory);

  const categoryLinks = categoryLinksFor(menu.categories.map((category) => category.id));
  const showTabs = !showAllCategories && menu.categories.length > 1 && categoryLinks.length === 0;
  const hasHeaderBlock = showHeading || showTabs || categoryLinks.length > 0;
  // With a single category on show, the section heading already names it.
  const showCategoryHeadings =
    showAllCategories && visibleCategories.length > 1;

  return (
    <section
      id={id}
      aria-labelledby={showHeading ? `${id}-heading` : undefined}
      aria-label={showHeading ? undefined : heading}
      className={cn(
        "bg-grain relative isolate scroll-mt-24 overflow-hidden pb-20 sm:pb-28",
        hasHeaderBlock ? "pt-20 sm:pt-28" : "pt-12",
      )}
    >
      {/* Ambience sits behind the cards and stays faint, so dishes stay sharp */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight className="opacity-60" />
        <Smoke intensity={0.35} layers={2} />
        <div className="from-coal absolute inset-x-0 top-0 h-40 bg-gradient-to-b to-transparent" />
      </div>

      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div
          className={cn(
            "flex flex-col gap-5",
            hasHeaderBlock && "mb-10 sm:mb-14",
          )}
        >
          {showHeading ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <SectionMark label="Menu" />
              <h2
                id={`${id}-heading`}
                className="font-rough text-bone relative inline-block text-[clamp(2.75rem,9vw,5.5rem)] leading-[0.95]"
              >
                {heading}
                <BrushUnderline className="text-brand absolute -bottom-3 start-0 h-4 w-[110%]" />
              </h2>
              {subheading ? (
                <p className="text-ash text-balance-rtl mt-6 max-w-xl text-lg">
                  {subheading}
                </p>
              ) : null}
            </motion.div>
          ) : null}

          {categoryLinks.length > 0 ? (
            <nav aria-label="קטגוריות">
              <ul className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0">
                {categoryLinks.map((route) => (
                  <li key={route.slug} className="shrink-0">
                    <Link
                      href={categoryPublicPath(route.slug)}
                      className="border-bone/15 text-bone hover:border-brand hover:bg-brand inline-flex min-h-11 items-center rounded-full border px-5 py-2.5 text-[0.95rem] font-bold transition-colors"
                    >
                      {route.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {showTabs ? (
            <div
              role="tablist"
              aria-label="קטגוריות בתפריט"
              className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0"
            >
              {menu.categories.map((category) => {
                const active = category.id === activeCategory;
                return (
                  <button
                    key={category.id}
                    role="tab"
                    aria-selected={active}
                    type="button"
                    onClick={() => setActiveCategory(category.id)}
                    className={cn(
                      "relative isolate min-h-11 shrink-0 rounded-full border px-5 py-2.5 text-[0.95rem] font-bold transition-colors",
                      active
                        ? "border-brand text-bone"
                        : "border-bone/15 text-ash hover:border-bone/35 hover:text-bone",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId={`${id}-tab`}
                        className="bg-brand absolute inset-0 -z-10 rounded-full"
                        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      />
                    ) : null}
                    {category.name}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showAllCategories ? "all" : activeCategory}
            initial={reduceMotion ? false : { opacity: 0, y: 18, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-16"
          >
            {visibleCategories.map((category) => {
              const dishes = menu.dishes.filter(
                (dish) => dish.categoryId === category.id,
              );
              if (dishes.length === 0) return null;

              return (
                <div key={category.id} id={`category-${category.id}`} className="scroll-mt-28">
                  {showCategoryHeadings ? (
                    <div className="mb-7">
                      <CategoryHeading categoryId={category.id} name={category.name} />
                      {category.tagline ? (
                        <p className="text-brand font-script mt-1 text-2xl">{category.tagline}</p>
                      ) : null}
                    </div>
                  ) : category.tagline ? (
                    <p className="text-brand font-script mb-7 text-3xl">
                      {category.tagline}
                    </p>
                  ) : null}

                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {dishes.map((dish, index) => (
                      <DishCard
                        key={dish.id}
                        dish={dish}
                        index={index}
                        priority={index < 3}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

function CategoryHeading({ categoryId, name }: { categoryId: string; name: string }) {
  const href = storeCategoryPath(categoryId);
  if (!href) return <h3 className="font-rough text-bone text-4xl">{name}</h3>;

  return (
    <h3 className="font-rough text-bone text-4xl">
      <Link href={href} className="hover:text-brand underline-offset-8 hover:underline">
        {name}
      </Link>
    </h3>
  );
}
