"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { DishCard } from "@/components/menu/dish-card";
import { SectionMark } from "@/components/ui/brush";
import { SearchIcon } from "@/components/ui/icons";
import { EmberLight, Smoke } from "@/components/ui/smoke";
import { categoryLinksFor, categoryPublicPath, storeCategoryPath } from "@/lib/seo-routes";
import type { Dish, MenuData } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Case, niqqud, geresh and spacing don't matter when searching. */
const SEARCH_SYNONYMS: Record<string, string> = {
  "באגט": "בגט",
  "צבטה": "גבטה",
  "גבטה": "גבטה",
  "צמצורי": "צימיצורי",
};
function normaliseSearch(value: string): string {
  const cleaned = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0591-\u05C7]/g, "")
    .replace(/[׳'"״`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned
    .split(" ")
    .map((word) => SEARCH_SYNONYMS[word] ?? word)
    .join(" ");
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
        "bg-grain relative isolate scroll-mt-24 overflow-hidden pb-16 sm:pb-24",
        hasHeaderBlock ? "pt-14 sm:pt-20" : "pt-8 sm:pt-10",
      )}
    >
      {/* Ambience sits behind the cards and stays faint, so dishes stay sharp */}
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <EmberLight className="opacity-60" />
        <Smoke intensity={0.35} layers={2} />
        <div className="from-coal absolute inset-x-0 top-0 h-40 bg-gradient-to-b to-transparent" />
      </div>

      <div className="section-shell relative">
        <div
          className={cn(
            "flex flex-col gap-5",
            hasHeaderBlock && "mb-8 sm:mb-12",
          )}
        >
          {showHeading ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <SectionMark label="ציפיתה · דימונה" />
              <h2 id={`${id}-heading`} className="section-title">
                {heading}
              </h2>
              {subheading ? (
                <p className="section-lead mt-4 max-w-xl">{subheading}</p>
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
                      className="chip"
                    >
                      {route.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}

          {searchable ? (
            <div className="glass-bar sticky top-[4.75rem] z-30 -mx-2 flex flex-col gap-3 rounded-[1.75rem] p-3 sm:top-[5.25rem] sm:p-4" role="search">
              <label htmlFor={`${id}-search`} className="sr-only">
                חיפוש בתפריט
              </label>
              <div className="relative max-w-xl">
                <SearchIcon className="text-gold pointer-events-none absolute top-1/2 start-5 h-5 w-5 -translate-y-1/2" />
                <input
                  id={`${id}-search`}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="חיפוש מנה, למשל: שניצל, בגט, צ'יפס"
                  autoComplete="off"
                  enterKeyHint="search"
                  className="field-input !rounded-full ps-13"
                />
              </div>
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
                      className={cn("chip shrink-0", active && "chip-active")}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </div>
              <p aria-live="polite" className="text-ash px-2 text-[0.85rem] font-semibold">
                {needle || filterCategory ? (
                  <>
                    נמצאו <span className="num text-bone font-black">{resultCount}</span> מנות
                  </>
                ) : (
                  "בוחרים קטגוריה או מחפשים מנה"
                )}
              </p>
            </div>
          ) : null}

          {showTabs ? (
            // Toggle buttons, not an APG tablist: there is no tabpanel or
            // arrow-key pattern here, so aria-pressed states the truth.
            <div
              role="group"
              aria-label="קטגוריות בתפריט"
              className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0"
            >
              {menu.categories.map((category) => {
                const active = category.id === activeCategory;
                return (
                  <button
                    key={category.id}
                    aria-pressed={active}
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
                        className="absolute inset-0 -z-10 rounded-full bg-[linear-gradient(135deg,#c40f22,#a80e1e_60%,#7d0a16)]"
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
          <div className="card-surface p-10 text-center">
            <p className="font-display text-bone text-2xl">לא מצאנו מנה שמתאימה לחיפוש.</p>
            <p className="text-ash mt-2">אפשר לנסות שם אחר, או להציג את כל התפריט.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setFilterCategory(null);
              }}
              className="chip chip-active mt-5"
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
            className="space-y-14 sm:space-y-20"
          >
            {visibleCategories.map((category) => {
              const dishes = dishesOf(category.id);
              if (dishes.length === 0) return null;

              return (
                <div key={category.id} id={`category-${category.id}`} className="scroll-mt-28">
                  {showCategoryHeadings ? (
                    <div className="mb-7 flex flex-wrap items-end gap-x-5 gap-y-2">
                      <CategoryHeading categoryId={category.id} name={category.name} />
                      {category.tagline ? (
                        <p className="text-gold pb-1.5 font-semibold">{category.tagline}</p>
                      ) : null}
                      <span aria-hidden="true" className="rule-ember mb-3 hidden min-w-16 flex-1 sm:block" />
                    </div>
                  ) : category.tagline ? (
                    <p className="text-gold mb-7 text-lg font-semibold">
                      {category.tagline}
                    </p>
                  ) : null}

                  <div className="grid gap-4 min-[520px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                    {dishes.map((dish, index) => (
                      // No priority here: the page's one LCP image (hero or
                      // dish photo) owns it; cards lazy-load below the fold.
                      <DishCard key={dish.id} dish={dish} index={index} />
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
  if (!href)
    return <h3 className="display-title text-4xl sm:text-[2.75rem]">{name}</h3>;

  return (
    <h3 className="display-title text-4xl sm:text-[2.75rem]">
      <Link href={href} className="transition-colors hover:text-brand-text">
        {name}
      </Link>
    </h3>
  );
}
