import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

const PAGE_SIZE = 50;

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdmin("audit.view");
  const params = await searchParams;
  const page = Math.max(1, Number(Array.isArray(params.page) ? params.page[0] : params.page) || 1);
  const [rows, total] = await Promise.all([
    getPrisma().auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    getPrisma().auditLog.count(),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">יומן פעולות</h1>
        <p className="text-ash mt-2">כל פעולה רגישה בניהול: מי, מתי ומה. היומן לא ניתן לעריכה מהממשק.</p>
      </div>

      <div className="border-bone/12 bg-ink/60 overflow-x-auto rounded-[var(--radius-card)] border">
        <table className="w-full text-[0.85rem]">
          <thead className="text-ash text-right">
            <tr className="border-bone/10 border-b">
              <th className="px-4 py-3 font-bold">זמן</th>
              <th className="px-4 py-3 font-bold">משתמש</th>
              <th className="px-4 py-3 font-bold">פעולה</th>
              <th className="px-4 py-3 font-bold">יעד</th>
              <th className="px-4 py-3 font-bold">פרטים</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-ash px-4 py-8 text-center">
                  אין עדיין רשומות.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="border-bone/10 border-b align-top">
                  <td className="text-ash num whitespace-nowrap px-4 py-2.5">
                    {row.createdAt.toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}
                  </td>
                  <td className="text-bone px-4 py-2.5" dir="ltr">
                    {row.actorEmail ?? "—"}
                  </td>
                  <td className="text-bone num px-4 py-2.5" dir="ltr">
                    {row.action}
                  </td>
                  <td className="text-ash px-4 py-2.5" dir="ltr">
                    {row.entityType}
                    {row.entityId ? ` · ${row.entityId}` : ""}
                  </td>
                  <td className="text-ash max-w-[22rem] break-words px-4 py-2.5 font-mono text-[0.75rem]" dir="ltr">
                    {row.details ? JSON.stringify(row.details) : ""}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 ? (
        <nav aria-label="דפדוף" className="flex items-center justify-center gap-3">
          {page > 1 ? (
            <Link href={`/admin/audit?page=${page - 1}`} className="text-brand-text font-bold underline">
              הקודם
            </Link>
          ) : null}
          <span className="text-ash num text-sm">
            {page} / {pages}
          </span>
          {page < pages ? (
            <Link href={`/admin/audit?page=${page + 1}`} className="text-brand-text font-bold underline">
              הבא
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
