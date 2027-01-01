import type { Prisma, PrismaClient } from "@prisma/client";

import { hoursConfigured, israelClock, TIME_ZONE } from "@/lib/hours";
import { fromAgorot } from "@/lib/money";
import { emailConfigured, whatsappConfigured } from "@/lib/notifications/channels";
import { readNotificationSettings } from "@/lib/notifications/enqueue";
import { NOT_CONFIGURED_PREFIX } from "@/lib/notifications/worker";
import { paymentProviderStatus } from "@/lib/payments";
import type { SiteSettings } from "@/lib/types";

/**
 * Everything on the dashboard comes from the database. "Sales" counts orders
 * that were actually placed — not cancelled and not waiting on a payment.
 */

function offsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** Midnight in Israel for the Israel calendar date `date` (YYYY-MM-DD). */
export function israelMidnight(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d));
  return new Date(guess.getTime() - offsetMinutes(guess) * 60_000);
}

export function periodStarts(now: Date) {
  const clock = israelClock(now);
  const today = israelMidnight(clock.date);
  const weekStartDate = new Date(`${clock.date}T12:00:00Z`);
  weekStartDate.setUTCDate(weekStartDate.getUTCDate() - clock.day);
  const week = israelMidnight(weekStartDate.toISOString().slice(0, 10));
  const month = israelMidnight(`${clock.date.slice(0, 8)}01`);
  return { today, week, month };
}

const PLACED: Prisma.OrderWhereInput = { status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } };

async function sales(db: PrismaClient, from: Date): Promise<{ count: number; total: number }> {
  const result = await db.order.aggregate({
    where: { ...PLACED, createdAt: { gte: from } },
    _sum: { totalAgorot: true },
    _count: { _all: true },
  });
  return { count: result._count._all, total: fromAgorot(result._sum.totalAgorot ?? 0) };
}

export type DashboardData = Awaited<ReturnType<typeof dashboardData>>;

export async function dashboardData(db: PrismaClient, settings: SiteSettings, now = new Date()) {
  const { today, week, month } = periodStarts(now);
  const stuckBefore = new Date(now.getTime() - 15 * 60_000);

  const [
    salesToday,
    salesWeek,
    salesMonth,
    openByStatus,
    cancelledMonth,
    paymentFailures,
    notificationFailed,
    notificationStuck,
    notificationWaiting,
    topProducts,
    recent,
    notify,
  ] = await Promise.all([
    sales(db, today),
    sales(db, week),
    sales(db, month),
    db.order.groupBy({
      by: ["status"],
      where: { status: { in: ["PENDING_CONFIRMATION", "CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] } },
      _count: true,
    }),
    db.order.count({ where: { status: "CANCELLED", createdAt: { gte: month } } }),
    db.payment.count({ where: { status: "FAILED", createdAt: { gte: week } } }),
    db.notificationOutbox.count({ where: { status: "FAILED" } }),
    db.notificationOutbox.count({
      where: {
        OR: [
          { status: "PENDING", createdAt: { lt: stuckBefore } },
          { status: "PROCESSING", lockedAt: { lt: stuckBefore } },
        ],
      },
    }),
    db.notificationOutbox.count({
      where: {
        createdAt: { gte: week },
        OR: [
          { status: "SKIPPED" },
          { status: "PENDING", lastError: { startsWith: NOT_CONFIGURED_PREFIX } },
        ],
      },
    }),
    db.orderItem.groupBy({
      by: ["dishName"],
      where: { order: { is: { ...PLACED, createdAt: { gte: month } } } },
      _sum: { quantity: true, lineTotalAgorot: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    db.order.findMany({
      where: { status: { not: "PENDING_PAYMENT" } },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        number: true,
        customerName: true,
        orderType: true,
        status: true,
        paymentStatus: true,
        totalAgorot: true,
        createdAt: true,
      },
    }),
    readNotificationSettings(db),
  ]);

  const provider = paymentProviderStatus();
  const warnings: { text: string; href: string }[] = [];
  if (!settings.acceptingOrders) warnings.push({ text: "ההזמנות באתר מושהות כרגע", href: "/admin/settings" });
  if (!hoursConfigured(settings)) {
    warnings.push({ text: "לא הוגדרו שעות פעילות — האתר מקבל הזמנות בכל שעה", href: "/admin/settings" });
  }
  if (!settings.phone) warnings.push({ text: "חסר טלפון של העסק", href: "/admin/settings" });
  if (!notify.notificationEmail && !notify.emailFromEnv) {
    warnings.push({ text: "לא הוגדר מייל לקבלת הזמנות", href: "/admin/notifications" });
  }
  if (!emailConfigured()) {
    warnings.push({ text: "שליחת מייל ממתינה להגדרה (RESEND_API_KEY, ORDER_FROM_EMAIL)", href: "/admin/notifications" });
  }
  if (notify.whatsappEnabled && !whatsappConfigured("NEW_ORDER")) {
    warnings.push({ text: "WhatsApp Business ממתין להגדרה בשרת", href: "/admin/notifications" });
  }
  if (settings.onlinePaymentEnabled && !provider.configured) {
    warnings.push({ text: "תשלום מקוון מופעל אך ספק סליקה לא הוגדר — האפשרות מוסתרת מהלקוחות", href: "/admin/settings" });
  }
  if (!process.env.CRON_SECRET) {
    warnings.push({ text: "CRON_SECRET לא הוגדר — ניסיונות חוזרים של התראות רצים רק כשמישהו בפאנל", href: "/admin/notifications" });
  }

  return {
    sales: { today: salesToday, week: salesWeek, month: salesMonth },
    averageOrder: salesMonth.count > 0 ? Math.round((salesMonth.total / salesMonth.count) * 100) / 100 : 0,
    open: Object.fromEntries(openByStatus.map((row) => [row.status, row._count])) as Record<string, number>,
    openTotal: openByStatus.reduce((sum, row) => sum + row._count, 0),
    cancelledMonth,
    paymentFailures,
    notifications: { failed: notificationFailed, stuck: notificationStuck, waiting: notificationWaiting },
    topProducts: topProducts.map((row) => ({
      name: row.dishName,
      quantity: row._sum?.quantity ?? 0,
      revenue: fromAgorot(row._sum?.lineTotalAgorot ?? 0),
    })),
    recent: recent.map((row) => ({ ...row, total: fromAgorot(row.totalAgorot), createdAt: row.createdAt.toISOString() })),
    warnings,
  };
}
