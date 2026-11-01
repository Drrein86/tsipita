/**
 * Email identities. The sender is a public restaurant address. The owner inbox
 * lives only in ORDER_NOTIFICATION_EMAIL (or the admin field) — never in source.
 */

export const ORDER_FROM_EMAIL_DEFAULT = "ציפיתה <orders@tzipita.com>";

export function orderFromEmail(): string | null {
  return process.env.ORDER_FROM_EMAIL?.trim() || ORDER_FROM_EMAIL_DEFAULT;
}

/** Env wins so the private inbox is not copied into the database or the repo. */
export function ownerNotificationEmail(stored: string | null | undefined): string | null {
  return process.env.ORDER_NOTIFICATION_EMAIL?.trim() || stored?.trim() || null;
}

export function businessEmailRecipient(settings: {
  notificationEmail: string | null;
  emailEnabled: boolean;
}): string | null {
  const fromEnv = process.env.ORDER_NOTIFICATION_EMAIL?.trim();
  if (fromEnv) return fromEnv;
  if (settings.emailEnabled && settings.notificationEmail) return settings.notificationEmail;
  return null;
}
