import { describe, expect, it } from "vitest";

import { jsonForScript } from "@/components/seo/json-ld";
import { contentSecurityPolicy } from "@/lib/security/csp";
import { dishCopyFor } from "@/lib/seo-copy";
import { categoryPublicPath, dishPath, isReservedSlug } from "@/lib/seo-routes";
import { TRACKED_KEYWORDS } from "@/lib/growth/keywords";

describe("structured data", () => {
  it("cannot be closed early by text from the admin", () => {
    const out = jsonForScript({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
});

describe("dish pages", () => {
  it("keeps the launch URLs", () => {
    expect(dishPath({ id: "hamburger", slug: "hamburger", categoryId: "mains" })).toBe("/menu/burger");
  });

  it("gives a new main dish a page under its own slug", () => {
    expect(dishPath({ id: "dish-1", slug: "shawarma", categoryId: "mains" })).toBe("/menu/shawarma");
  });

  it("keeps sides and drinks on the category pages", () => {
    expect(dishPath({ id: "dish-2", slug: "pickles", categoryId: "sides" })).toBeNull();
  });

  it("does not let a dish take a category or another dish's URL", () => {
    expect(isReservedSlug("drinks")).toBe(true);
    expect(isReservedSlug("burger", "dish-1")).toBe(true);
    expect(isReservedSlug("burger", "hamburger")).toBe(false);
    expect(isReservedSlug("shawarma", "dish-1")).toBe(false);
  });

  it("writes page copy for a new dish only from its saved data", () => {
    const copy = dishCopyFor({ id: "dish-1", name: "שווארמה", description: "שווארמה הודו בלאפה" });
    expect(copy.h1).toBe("שווארמה");
    expect(copy.intro).toBe("שווארמה הודו בלאפה");
  });
});

describe("content security policy", () => {
  it("allows only nonce'd scripts in production and forbids framing", () => {
    const csp = contentSecurityPolicy("abc", { dev: false, https: true });
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("does not upgrade requests on a plain-http host", () => {
    expect(contentSecurityPolicy("abc", { dev: false, https: false })).not.toContain("upgrade-insecure-requests");
  });
});

describe("first-place targets", () => {
  it("one page owns the hamburger query", () => {
    expect(categoryPublicPath("burgers")).toBe("/menu/burger");
    expect(TRACKED_KEYWORDS.find((k) => k.query === "המבורגר בדימונה")?.targetPath).toBe("/menu/burger");
    expect(TRACKED_KEYWORDS.find((k) => k.query === "מסעדות בדימונה")?.targetPath).toBe("/dimona/restaurants");
  });
});
