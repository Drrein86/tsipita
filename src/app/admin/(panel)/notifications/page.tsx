import Link from "next/link";

import { NotificationList } from "@/components/admin/notification-list";
import { NotificationsManager } from "@/components/admin/notifications-manager";
import { requireAdmin } from "@/lib/auth";
import { emailConfigured, whatsappConfigured } from "@/lib/notifications/channels";
import { readNotificationSettings } from "@/lib/notifications/enqueue";
import { NOT_CONFIGURED_PREFIX } from "@/lib/notifications/worker";
import { referenceOf } from "@/lib/orders/repo";
import { getPrisma } from "@/lib/prisma";

export default async function AdminNotificationsPage() {
  await requireAdmin("notifications.manage");
  const db = getPrisma();
  const [settings, recent, counts, waitingForSetup] = await Promise.all([
    readNotificationSettings(db),
    db.notificationOutbox.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { order: { select: { id: true, number: true } } },
    }),
    db.notificationOutbox.groupBy({ by: ["status"], _count: true }),
    // Not-configured rows now wait in PENDING with a long backoff (legacy
    // rows may still be SKIPPED); count both as "waiting for setup".
    db.notificationOutbox.count({
      where: { status: "PENDING", lastError: { startsWith: NOT_CONFIGURED_PREFIX } },
    }),
  ]);
  const count = (status: string) => counts.find((row) => row.status === status)?._count ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">התראות</h1>
        <p className="text-ash mt-2">
          לאן נשלחות הודעות על הזמנות, ומה מצב כל הודעה. הזמנה נשמרת גם כשהודעה נכשלת.
        </p>
      </div>

      <NotificationsManager
        settings={settings}
        channels={{
          email: emailConfigured(),
          whatsappBusiness: whatsappConfigured("NEW_ORDER"),
          whatsappCustomer: whatsappConfigured("ORDER_RECEIVED") && whatsappConfigured("ORDER_READY"),
          cron: Boolean(process.env.CRON_SECRET),
        }}
      />

      <section className="border-bone/12 bg-ink/60 rounded-[var(--radius-card)] border p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-bone text-2xl leading-none">הודעות אחרונות</h2>
          <p className="text-ash text-[0.85rem]">
            נשלחו <span className="num">{count("SENT")}</span> · נכשלו <span className="num">{count("FAILED")}</span> · בתור{" "}
            <span className="num">{count("PENDING") + count("PROCESSING")}</span> · ממתינות להגדרה{" "}
            <span className="num">{count("SKIPPED") + waitingForSetup}</span>
          </p>
        </div>
        {recent.length === 0 ? (
          <p className="text-ash">עדיין לא נוצרו הודעות.</p>
        ) : (
          <div className="space-y-4">
            {Object.entries(
              recent.reduce<Record<string, typeof recent>>((groups, row) => {
                const key = row.order?.id ?? "none";
                (groups[key] ??= []).push(row);
                return groups;
              }, {}),
            ).map(([orderId, rows]) => (
              <div key={orderId}>
                {rows[0].order ? (
                  <Link href={`/admin/orders/${rows[0].order.id}`} className="text-bone num text-sm font-bold underline">
                    {referenceOf(rows[0].order.number)}
                  </Link>
                ) : null}
                <NotificationList
                  canResend
                  rows={rows.map((row) => ({
                    id: row.id,
                    channel: row.channel,
                    audience: row.audience,
                    template: row.template,
                    status: row.status,
                    attempts: row.attempts,
                    lastError: row.lastError,
                  }))}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
