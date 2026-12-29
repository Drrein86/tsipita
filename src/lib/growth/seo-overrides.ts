import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

/** SEO editor persistence without a schema migration: drafts/published overrides
 * are AuditLog rows (entityType=SeoOverride, entityId=path). Latest published wins
 * on the public Dimona pages; drafts never affect the site until approved publish. */
export interface SeoOverride {
  path: string;
  title?: string;
  description?: string;
  h1?: string;
  intro?: string;
  faqQ?: string;
  faqA?: string;
  internalLinks?: string;
  status: "draft" | "published";
  updatedAt?: string;
}

function parse(details: unknown, path: string, status: "draft" | "published", updatedAt: Date): SeoOverride {
  const d = (details ?? {}) as Record<string, string>;
  return { path, title: d.title, description: d.description, h1: d.h1, intro: d.intro, faqQ: d.faqQ, faqA: d.faqA, internalLinks: d.internalLinks, status, updatedAt: updatedAt.toISOString() };
}

export async function listSeoOverrides(): Promise<SeoOverride[]> {
  if (!isDatabaseConfigured()) return [];
  try {
    const rows = await getPrisma().auditLog.findMany({
      where: { entityType: "SeoOverride" },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const seen = new Set<string>();
    const out: SeoOverride[] = [];
    for (const row of rows) {
      const key = `${row.entityId}|${row.action}`;
      if (!row.entityId || seen.has(key)) continue;
      seen.add(key);
      out.push(parse(row.details, row.entityId, row.action === "seo.publish" ? "published" : "draft", row.createdAt));
    }
    return out;
  } catch {
    return [];
  }
}

export async function publishedSeoOverride(path: string): Promise<SeoOverride | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const row = await getPrisma().auditLog.findFirst({
      where: { entityType: "SeoOverride", entityId: path, action: "seo.publish" },
      orderBy: { createdAt: "desc" },
    });
    return row ? parse(row.details, path, "published", row.createdAt) : null;
  } catch {
    return null;
  }
}
