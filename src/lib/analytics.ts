/**
 * Pure helpers for GA4 measurement. Kept separate from the client component
 * so the privacy rules (no order token, no WhatsApp message text, no admin
 * pages) are unit-testable.
 */

/** The measurement ID, from the canonical env name or the legacy alias. */
export function gaMeasurementId(
  primary: string | undefined,
  legacy: string | undefined,
): string | null {
  const candidate = (primary ?? legacy ?? "").trim().toUpperCase();
  return /^G-[A-Z0-9]{4,}$/.test(candidate) ? candidate : null;
}

/** Pages that must never be measured: the admin and private order links. */
export function isPrivatePath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/order/");
}

/** A path safe to send to Google: private tokens are stripped. */
export function safePagePath(pathname: string): string {
  if (pathname.startsWith("/order/")) return "/order/[token]";
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return "/admin";
  return pathname;
}

export type ConversionClick = "phone_click" | "whatsapp_click" | "begin_checkout_click" | "order_click";

/** Which conversion a link click represents, if any. */
export function conversionClick(href: string, track: string | undefined): ConversionClick | null {
  if (href.startsWith("tel:")) return "phone_click";
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) return "whatsapp_click";
  if (href === "/checkout" || href.startsWith("/checkout?") || href.startsWith("/checkout#")) {
    return "begin_checkout_click";
  }
  if (track === "order" || href === "/menu" || href.startsWith("/menu/") || href.startsWith("/menu?")) {
    return "order_click";
  }
  return null;
}

/**
 * The link as reported to Google. Query strings are dropped: the WhatsApp
 * order link carries the customer's name, phone and address in `?text=`.
 */
export function safeLinkUrl(href: string): string {
  if (href.startsWith("tel:")) return "tel:";
  try {
    const url = new URL(href, "https://www.tzipita.com");
    return `${url.origin}${safePagePath(url.pathname)}`;
  } catch {
    return href.split(/[?#]/)[0] ?? href;
  }
}
