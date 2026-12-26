"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { DishCard } from "@/components/menu/dish-card";
import { BrushUnderline, SectionMark } from "@/components/ui/brush";
import { EmberLight, Smoke } from "@/components/ui/smoke";
import { categoryLinksFor, categoryPublicPath, storeCategoryPath } from "@/lib/seo-routes";
import type { Dish, MenuData } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Case, niqqud, geresh and spacing don't matter when searching. */
function normaliseSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[׳'"״`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function MenuSection({
  menu,
  heading = "התפריט",
  subheading,
  id = "menu",
  /** Shows every category at once instead of filtering by tab. */
  showAllCategories = false,
  /** Off when the page already carries its own title. */
  showHeading = true,
  /** Search box and category filter (full menu page). */
  searchable = false,
}: {
  menu: Pick<MenuData, "categories" | "dishes">;
  heading?: string;
  subheading?: string;
  id?: string;
  showAllCategories?: boolean;
  showHeading?: boolean;
  searchable?: boolean;
}) {
  const [activeCategory, setActiveCategory] = useState(
    menu.categories[0]?.id ?? "",
  );
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();

  const needle = normaliseSearch(query);
  const matches = (dish: Dish) =>
    !needle ||
    normaliseSearch(
      [dish.name, dish.description ?? "", ...dish.variants.map((variant) => variant.label)].join(" "),
    ).includes(needle);
  const dishesOf = (categoryId: string) =>
    menu.dishes.filter((dish) => dish.categoryId === categoryId && (!searchable || matches(dish)));

  const visibleCategories = showAllCategories
    ? menu.categories.filter((category) => !searchable || !filterCategory || category.id === filterCategory)
    : menu.categories.filter((category) => category.id === activeCategory);
  const resultCount = visibleCategories.reduce((sum, category) => sum + dishesOf(category.id).length, 0);

  const categoryLinks = searchable ? [] : categoryLinksFor(menu.categories.map((category) => category.id));
  const showTabs = !showAllCategories && menu.categories.length > 1 && categoryLinks.length === 0;
  const hasHeaderBlock = showHeading || showTabs || categoryLinks.length > 0 || searchable;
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

          {searchable ? (
            <div className="border-bone/10 bg-coal/85 sticky top-16 z-30 -mx-2 flex flex-col gap-3 rounded-3xl border p-3 backdrop-blur-xl sm:top-[4.5rem] sm:p-4" role="search">
              <label htmlFor={`${id}-search`} className="sr-only">
                חיפוש בתפריט
              </label>
              <input
                id={`${id}-search`}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="חיפוש מנה, למשל: שניצל, בגט, צ'יפס"
                autoComplete="off"
                enterKeyHint="search"
                className="border-bone/15 bg-ink/80 text-bone placeholder:text-ash/70 focus-visible:border-brand h-13 w-full max-w-xl rounded-full border px-6 text-base outline-none"
              />
              <div
                role="group"
                aria-label="סינון לפי קטגוריה"
                className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0"
              >
                {[{ id: null, name: "הכול" }, ...menu.categories].map((category) => {
                  const active = filterCategory === category.id;
                  return (
                    <button
                      key={category.id ?? "all"}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setFilterCategory(category.id)}
                      className={cn(
                        "min-h-11 shrink-0 rounded-full border px-5 py-2.5 text-[0.95rem] font-bold transition-colors",
                        active
                          ? "border-brand bg-brand text-bone"
                          : "border-bone/15 text-ash hover:border-bone/35 hover:text-bone",
                      )}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </div>
              <p className="sr-only" aria-live="polite">
                {needle || filterCategory ? `נמצאו ${resultCount} מנות` : ""}
              </p>
            </div>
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

        {searchable && resultCount === 0 ? (
          <div className="border-bone/12 rounded-[var(--radius-card)] border p-8 text-center">
            <p className="text-bone text-lg font-bold">לא מצאנו מנה שמתאימה לחיפוש.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilterCategory(null);
              }}
              className="text-brand mt-3 font-bold underline underline-offset-4"
            >
              להציג את כל התפריט
            </button>
          </div>
        ) : null}

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={showAllCategories ? `all-${filterCategory ?? ""}` : activeCategory}
            initial={reduceMotion ? false : { opacity: 0, y: 18, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-16"
          >
            {visibleCategories.map((category) => {
              const dishes = dishesOf(category.id);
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

                  <div className="grid gap-4 min-[520px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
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
