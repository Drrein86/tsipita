/**
 * Email identities. The sender is a public restaurant address. The owner inbox
 * lives only in ORDER_NOTIFICATION_EMAIL (or the admin field) — never in source.
 */

export const ORDER_FROM_EMAIL_DEFAULT = "ציפיתה <orders@tzipita.com>";

export function orderFromEmail(): string | null {
  return process.env.ORDER_FROM_EMAIL?.trim() || ORDER_FROM_EMAIL_DEFAULT;
}

/**
 * Server-side only: env wins so the private inbox is not copied into the
 * database or the repo. Never return this value to the admin form — expose
 * only `envNotificationEmailConfigured()` there.
 */
export function ownerNotificationEmail(stored: string | null | undefined): string | null {
  return process.env.ORDER_NOTIFICATION_EMAIL?.trim() || stored?.trim() || null;
}

/** Whether the env inbox is set, without revealing the address itself. */
export function envNotificationEmailConfigured(): boolean {
  return Boolean(process.env.ORDER_NOTIFICATION_EMAIL?.trim());
}

export function businessEmailRecipient(settings: {
  notificationEmail: string | null;
  emailEnabled: boolean;
}): string | null {
  // The owner's on/off switch governs every destination, env included:
  // turning business email off must actually stop it.
  if (!settings.emailEnabled) return null;
  return ownerNotificationEmail(settings.notificationEmail);
}
