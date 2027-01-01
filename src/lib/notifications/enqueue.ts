import type { NotificationAudience, NotificationChannel } from "@prisma/client";

import type { Db } from "@/lib/db/menu-repo";
import { businessEmailRecipient, envNotificationEmailConfigured } from "@/lib/notifications/destinations";
import type { NotificationSettings } from "@/lib/types";

/**
 * Writes outbox rows. Always called inside the same transaction as the state
 * change it announces, so a notice exists if and only if the change committed.
 */

export type NotificationTemplate =
  | "NEW_ORDER"
  | "ORDER_RECEIVED"
  | "ORDER_READY"
  | "ORDER_CANCELLED"
  | "ORDER_REFUNDED"
  | "DELIVERY_ALERT";

export async function readNotificationSettings(db: Db): Promise<NotificationSettings> {
  const row = await db.businessSettings.findUnique({
    where: { id: 1 },
    select: {
      notificationEmail: true,
      notificationWhatsapp: true,
      emailEnabled: true,
      whatsappEnabled: true,
      customerEmailEnabled: true,
      customerWhatsappEnabled: true,
    },
  });
  return {
    // Stored value only: this object reaches the admin form, and the env
    // address must neither be displayed there nor saved back into the DB.
    // Sending resolves the env address in businessEmailRecipient().
    notificationEmail: row?.notificationEmail ?? null,
    emailFromEnv: envNotificationEmailConfigured(),
    notificationWhatsapp: row?.notificationWhatsapp ?? null,
    emailEnabled: row?.emailEnabled ?? true,
    whatsappEnabled: row?.whatsappEnabled ?? true,
    customerEmailEnabled: row?.customerEmailEnabled ?? true,
    customerWhatsappEnabled: row?.customerWhatsappEnabled ?? false,
  };
}

type Target = {
  channel: NotificationChannel;
  audience: NotificationAudience;
  recipient: string;
};

type OrderContact = { id: string; customerPhone: string; customerEmail: string | null };

function targets(
  template: NotificationTemplate,
  order: OrderContact,
  settings: NotificationSettings,
): Target[] {
  const list: Target[] = [];
  const business = template === "NEW_ORDER" || template === "DELIVERY_ALERT";

  if (business) {
    const ownerInbox = businessEmailRecipient(settings);
    if (ownerInbox) {
      list.push({ channel: "EMAIL", audience: "BUSINESS", recipient: ownerInbox });
    }
    if (template === "NEW_ORDER" && settings.whatsappEnabled && settings.notificationWhatsapp) {
      list.push({ channel: "WHATSAPP", audience: "BUSINESS", recipient: settings.notificationWhatsapp });
    }
    return list;
  }

  if (settings.customerEmailEnabled && order.customerEmail) {
    list.push({ channel: "EMAIL", audience: "CUSTOMER", recipient: order.customerEmail });
  }
  if (settings.customerWhatsappEnabled) {
    list.push({ channel: "WHATSAPP", audience: "CUSTOMER", recipient: order.customerPhone });
  }
  return list;
}

/**
 * Idempotent: a second call for the same order and template adds nothing.
 * `dedupeSuffix` distinguishes repeatable events (a second charge, a second
 * refund) so their alert is not swallowed by an earlier one for this order.
 */
export async function enqueueOrderNotifications(
  db: Db,
  order: OrderContact,
  template: NotificationTemplate,
  settings?: NotificationSettings,
  dedupeSuffix?: string,
): Promise<number> {
  const resolved = settings ?? (await readNotificationSettings(db));
  const rows = targets(template, order, resolved).map((target) => ({
    orderId: order.id,
    template,
    channel: target.channel,
    audience: target.audience,
    recipient: target.recipient,
    dedupeKey: `${order.id}:${template}:${target.channel}:${target.audience}${dedupeSuffix ? `:${dedupeSuffix}` : ""}`,
  }));
  if (rows.length === 0) return 0;
  const result = await db.notificationOutbox.createMany({ data: rows, skipDuplicates: true });
  return result.count;
}
