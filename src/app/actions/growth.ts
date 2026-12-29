"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { assertAdmin, audit } from "@/lib/auth";
import { DIMONA_PAGES, dimonaPath } from "@/lib/dimona-pages";

/** Save SEO draft or publish after manual approval. Significant changes are
 * published only when the admin explicitly chooses publish in the form. */
export async function saveSeoOverride(formData: FormData): Promise<void> {
  const guard = await assertAdmin("settings.edit");
  if (!guard.ok) redirect("/admin/growth?error=permission");
  const path = String(formData.get("path") ?? "");
  const allowed = new Set(DIMONA_PAGES.map((p) => dimonaPath(p.slug)));
  if (!allowed.has(path)) redirect("/admin/growth?error=path");
  const publish = formData.get("intent") === "publish";
  const clean = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max) || undefined;
  const details = {
    title: clean("title", 120),
    description: clean("description", 300),
    h1: clean("h1", 160),
    intro: clean("intro", 2000),
    faqQ: clean("faqQ", 300),
    faqA: clean("faqA", 1000),
    internalLinks: clean("internalLinks", 1000),
  };
  await audit(guard.user, publish ? "seo.publish" : "seo.draft", "SeoOverride", path, details);
  if (publish) revalidatePath(path);
  revalidatePath("/admin/growth");
  redirect(`/admin/growth?saved=${publish ? "published" : "draft"}`);
}
