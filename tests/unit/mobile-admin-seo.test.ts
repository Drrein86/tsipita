import { afterEach, describe, expect, it, vi } from "vitest";

import { categoryCopy, dishCopy } from "@/lib/seo-copy";
import { categoryFormSchema } from "@/lib/validation";

describe("scroll lock", () => {
  afterEach(() => {
    vi.resetModules();
    // @ts-expect-error test cleanup
    delete globalThis.document;
  });

  it("releases only after every overlay closes, in any order", async () => {
    const html = { style: { overflow: "" } };
    const body = { style: { overflow: "" } };
    // @ts-expect-error minimal document double
    globalThis.document = { documentElement: html, body };
    const { lockScroll } = await import("@/lib/scroll-lock");

    // Dish dialog opens, then the cart opens before the dialog's exit
    // animation finishes, then the dialog closes first.
    const releaseDish = lockScroll();
    const releaseCart = lockScroll();
    expect(body.style.overflow).toBe("hidden");
    releaseDish();
    expect(body.style.overflow).toBe("hidden");
    releaseCart();
    expect(body.style.overflow).toBe("");
    expect(html.style.overflow).toBe("");

    // Double release is a no-op, and a fresh lock still works.
    releaseCart();
    const releaseMenu = lockScroll();
    expect(body.style.overflow).toBe("hidden");
    releaseMenu();
    expect(body.style.overflow).toBe("");
  });
});

describe("category form", () => {
  it("accepts a Hebrew category with an English id", () => {
    const parsed = categoryFormSchema.safeParse({
      id: "salads",
      name: "סלטים",
      tagline: "טרי מהבוקר",
      sortOrder: 4,
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects an id with spaces or Hebrew", () => {
    expect(
      categoryFormSchema.safeParse({ id: "סלטים חדשים", name: "סלטים", tagline: null, sortOrder: 1 })
        .success,
    ).toBe(false);
  });
});

describe("Dimona SEO copy", () => {
  it("names Dimona in every category and dish H1", () => {
    for (const slug of ["burgers", "sandwiches", "grilled-meat", "chicken", "side-dishes", "drinks"]) {
      expect(categoryCopy(slug)?.h1, slug).toContain("דימונה");
    }
    for (const id of ["hamburger", "sabich", "schnitzel", "pargiyot", "kebab"]) {
      expect(dishCopy(id)?.h1, id).toContain("דימונה");
    }
  });
});
