import { describe, expect, it } from "vitest";

import { DIMONA_PAGES, dimonaPage, dimonaPath } from "@/lib/dimona-pages";
import { categoryCopy, dishCopy } from "@/lib/seo-copy";
import { CATEGORY_ROUTES, DISH_ROUTES } from "@/lib/seo-routes";

describe("dimona landing pages", () => {
  it("covers the search groups with unique slugs, titles and H1s", () => {
    expect(DIMONA_PAGES.length).toBeGreaterThanOrEqual(12);
    for (const key of ["slug", "title", "h1"] as const) {
      expect(new Set(DIMONA_PAGES.map((page) => page[key])).size).toBe(DIMONA_PAGES.length);
    }
  });

  it("does not cannibalize dish or category pages", () => {
    const dishH1s = new Set(DISH_ROUTES.map((route) => dishCopy(route.id)?.h1));
    const categoryH1s = new Set(CATEGORY_ROUTES.map((route) => categoryCopy(route.slug)?.h1));
    for (const page of DIMONA_PAGES) {
      expect(dishH1s.has(page.h1)).toBe(false);
      expect(categoryH1s.has(page.h1)).toBe(false);
      expect(dimonaPath(page.slug)).toBe(`/dimona/${page.slug}`);
    }
  });

  it("every page has content, dishes and FAQ", () => {
    for (const page of DIMONA_PAGES) {
      expect(page.description.length).toBeGreaterThan(80);
      expect(page.sections.length).toBeGreaterThanOrEqual(2);
      expect(page.dishIds.length).toBeGreaterThanOrEqual(2);
      expect(page.faq.length).toBeGreaterThanOrEqual(3);
      expect(page.queries.length).toBeGreaterThanOrEqual(1);
    }
    expect(dimonaPage("food-delivery")?.queries).toContain("משלוחים בדימונה");
    expect(dimonaPage("nope")).toBeNull();
  });

  it("keeps kosher and bread wording correct", () => {
    const all = JSON.stringify(DIMONA_PAGES);
    expect(all).not.toContain("צ'בטה");
    expect(all).toContain("בגבטה");
    expect(all).toContain("אין גבינה על ההמבורגר הבשרי");
  });
});
