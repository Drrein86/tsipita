"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

import {
  conversionClick,
  gaMeasurementId,
  isPrivatePath,
  safeLinkUrl,
  safePagePath,
} from "@/lib/analytics";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
    __tzifitaGaReady?: boolean;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

const GA_ID = gaMeasurementId(
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID,
  process.env.NEXT_PUBLIC_GA_ID,
);

const PENDING_PURCHASE_KEY = "tzifita-ga-pending-purchase";
const SENT_PURCHASE_PREFIX = "tzifita-ga-purchase-sent:";

export type AnalyticsItem = {
  item_id: string;
  item_name: string;
  item_variant?: string;
  price: number;
  quantity: number;
};

function push(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event, ...params });
  window.gtag?.("event", event, params);
}

/**
 * GA4 + conversion tracking, live once NEXT_PUBLIC_GA_MEASUREMENT_ID is set
 * in Vercel. The admin and private order-status links are never measured,
 * and no customer detail (order token, WhatsApp message text) is sent.
 */
export function GoogleAnalytics({ nonce }: { nonce?: string }) {
  const pathname = usePathname() ?? "/";
  const privatePage = isPrivatePath(pathname);

  useEffect(() => {
    if (!GA_ID || pathname === "/admin" || pathname.startsWith("/admin/")) return;
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      const anchor = target.closest("a");
      const tracked = target.closest<HTMLElement>("[data-track]");
      const href = anchor?.getAttribute("href") ?? "";
      const name = conversionClick(href, tracked?.dataset.track ?? anchor?.dataset.track);
      if (!name) return;
      push(name, {
        link_url: safeLinkUrl(href),
        page_path: safePagePath(location.pathname),
        // Phone/WhatsApp clicks leave the page; beacon survives the unload.
        transport_type: "beacon",
      });
      // GA4 enhanced measurement also reports outbound clicks with the full
      // link URL — for WhatsApp that URL carries the customer's order text.
      // Stop the click here (navigation itself is untouched) so only the
      // sanitised event above is ever sent.
      if (name === "whatsapp_click" || name === "phone_click") {
        event.stopPropagation();
      }
    }
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [pathname]);

  // Never measure the admin, even when reached by client-side navigation
  // after the tag already loaded on a public page.
  useEffect(() => {
    if (!GA_ID) return;
    window[`ga-disable-${GA_ID}`] = pathname === "/admin" || pathname.startsWith("/admin/");
  }, [pathname]);

  if (!GA_ID || pathname === "/admin" || pathname.startsWith("/admin/")) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
        nonce={nonce}
      />
      <Script id="ga4-init" strategy="afterInteractive" nonce={nonce}>
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:${privatePage ? 'false' : 'true'},page_path:'${safePagePath(pathname)}',page_location:location.origin+'${safePagePath(pathname)}'});window.__tzifitaGaReady=true;`}
      </Script>
    </>
  );
}

/** The guest reached the checkout page. Fired once per checkout visit. */
export function trackBeginCheckout(value?: number, items?: AnalyticsItem[]) {
  push("begin_checkout", {
    currency: "ILS",
    ...(value !== undefined ? { value } : {}),
    ...(items?.length ? { items } : {}),
    page_path: "/checkout",
  });
}

export type PlacedOrder = {
  /** Human order reference, e.g. TS-1018. Used as the GA transaction id. */
  transactionId: string;
  /** Order total in shekels, as decided by the server. */
  value: number;
  items?: AnalyticsItem[];
};

/**
 * An order was placed and is not waiting for online payment. Deduplicated
 * per transaction in this browser, so an idempotent retry or a status-page
 * revisit never counts the same order twice.
 */
export function trackOrderPlaced(order: PlacedOrder) {
  if (typeof window === "undefined" || !order.transactionId) return;
  try {
    const sentKey = `${SENT_PURCHASE_PREFIX}${order.transactionId}`;
    if (sessionStorage.getItem(sentKey)) return;
    sessionStorage.setItem(sentKey, "1");
    sessionStorage.removeItem(PENDING_PURCHASE_KEY);
  } catch {
    // Storage blocked: still report the purchase once from here.
  }
  const params = {
    transaction_id: order.transactionId,
    value: order.value,
    currency: "ILS",
    ...(order.items?.length ? { items: order.items } : {}),
  };
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event: "order_placed", ...params });
  window.gtag?.("event", "purchase", params);
}

/**
 * Remember an order that is about to leave for the payment provider, so the
 * purchase is reported only when the guest returns and payment is confirmed
 * — never for an abandoned or failed payment.
 */
export function rememberPendingPurchase(order: PlacedOrder) {
  try {
    sessionStorage.setItem(PENDING_PURCHASE_KEY, JSON.stringify(order));
  } catch {
    // Storage blocked: the purchase simply will not be reported.
  }
}

/** On the order-status page: report a pending purchase once it is placed. */
export function flushPendingPurchase(transactionId: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(PENDING_PURCHASE_KEY);
    if (!raw) return;
    const order = JSON.parse(raw) as PlacedOrder;
    if (order.transactionId !== transactionId) return;
    // Returning from the payment provider is a fresh page load: wait until
    // the tag has run its config, or the purchase would be queued before it.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (window.__tzifitaGaReady && window.gtag) {
        window.clearInterval(timer);
        trackOrderPlaced(order);
      } else if (tries > 60) {
        window.clearInterval(timer);
      }
    }, 250);
  } catch {
    // Nothing readable stored; nothing to report.
  }
}
