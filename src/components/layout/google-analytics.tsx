"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import {
  conversionClick,
  gaMeasurementId,
  isAdminPath,
  pageViewParams,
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

/**
 * Events fired before the inline init script defines `gtag` (an early
 * add_to_cart, begin_checkout on mount, the first page_view) used to be
 * lost: a plain `{event}` object in dataLayer is GTM format, which
 * gtag.js ignores. They queue here instead and flush, in order, as soon
 * as the tag is configured. Once `gtag` exists its own dataLayer queue
 * preserves order until gtag.js loads.
 */
const eventQueue: { event: string; params: Record<string, unknown> }[] = [];

function gaReady(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.__tzifitaGaReady) &&
    typeof window.gtag === "function"
  );
}

function flushEventQueue() {
  if (!gaReady()) return;
  while (eventQueue.length > 0) {
    const next = eventQueue.shift()!;
    window.gtag!("event", next.event, next.params);
  }
}

function push(event: string, params: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;
  // Every event carries a sanitised page_location/page_path. Without it
  // GA4 fills page_location from the real URL — on /order/<token> that
  // would leak the private order token to Google.
  const pagePath = safePagePath(window.location.pathname);
  const safeParams = {
    page_path: pagePath,
    page_location: `${window.location.origin}${pagePath}`,
    ...params,
    // Caller params must never reintroduce the raw path.
    ...(typeof params.page_path === "string"
      ? { page_path: safePagePath(params.page_path) }
      : {}),
    ...(typeof params.page_location === "string"
      ? {
          page_location: `${window.location.origin}${safePagePath(
            (() => {
              try {
                return new URL(params.page_location).pathname;
              } catch {
                return pagePath;
              }
            })(),
          )}`,
        }
      : {}),
  };
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event, ...safeParams });
  if (!GA_ID) return;
  eventQueue.push({ event, params: safeParams });
  flushEventQueue();
}

/** Double-tap guard: same item event within 800ms counts once. */
const lastItemEvent = new Map<string, number>();
function isDuplicateItemEvent(event: string, item: AnalyticsItem): boolean {
  const key = `${event}:${item.item_id}:${item.item_variant ?? ""}:${item.quantity}`;
  const now = Date.now();
  const last = lastItemEvent.get(key) ?? 0;
  lastItemEvent.set(key, now);
  return now - last < 800;
}

/**
 * GA4 + conversion tracking, live once NEXT_PUBLIC_GA_MEASUREMENT_ID is set
 * in Vercel. The tag config sends no page_view of its own
 * (`send_page_view: false`): every pathname change — the first load and
 * client-side navigations alike — sends one manual, sanitised page_view.
 * The admin is never measured, an order-status link is reported only as
 * `/order/[token]`, and no customer detail (order token, WhatsApp message
 * text, free-text notes) is ever sent.
 */
export function GoogleAnalytics({ nonce }: { nonce?: string }) {
  const pathname = usePathname() ?? "/";
  const lastPageView = useRef<string | null>(null);
  const lastViewMenu = useRef(false);

  useEffect(() => {
    if (!GA_ID || isAdminPath(pathname)) return;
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
    window[`ga-disable-${GA_ID}`] = isAdminPath(pathname);
    if (isAdminPath(pathname)) {
      // Coming back to the same public page afterwards is a new view.
      lastPageView.current = null;
      lastViewMenu.current = false;
    }
  }, [pathname]);

  // Manual page_view per pathname (deduplicated against StrictMode
  // double-effects), plus view_menu once per visit to the menu page.
  // Events queue until the tag is ready, so the first view is not lost.
  useEffect(() => {
    if (!GA_ID) return;
    const params = pageViewParams(pathname, window.location.origin);
    if (params && lastPageView.current !== pathname) {
      lastPageView.current = pathname;
      push("page_view", params);
    }
    if (pathname === "/menu") {
      if (!lastViewMenu.current) {
        lastViewMenu.current = true;
        push("view_menu", { page_path: "/menu" });
      }
    } else {
      lastViewMenu.current = false;
    }
  }, [pathname]);

  // Flush anything queued before the init script ran.
  useEffect(() => {
    if (!GA_ID || eventQueue.length === 0) return;
    flushEventQueue();
    if (eventQueue.length === 0) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      flushEventQueue();
      if (eventQueue.length === 0 || tries > 120) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, [pathname]);

  if (!GA_ID || isAdminPath(pathname)) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
        nonce={nonce}
      />
      <Script id="ga4-init" strategy="afterInteractive" nonce={nonce}>
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA_ID}',{send_page_view:false});window.__tzifitaGaReady=true;`}
      </Script>
    </>
  );
}

/** A dish was opened (dialog or dish page). Menu data only — no PII. */
export function trackViewItem(item: AnalyticsItem) {
  if (isDuplicateItemEvent("view_item", item)) return;
  push("view_item", {
    currency: "ILS",
    value: item.price * item.quantity,
    items: [item],
    page_path: typeof window === "undefined" ? undefined : safePagePath(window.location.pathname),
  });
}

/** A line was added to the cart. The free-text note is never included. */
export function trackAddToCart(item: AnalyticsItem) {
  if (isDuplicateItemEvent("add_to_cart", item)) return;
  push("add_to_cart", {
    currency: "ILS",
    value: item.price * item.quantity,
    items: [item],
    page_path: typeof window === "undefined" ? undefined : safePagePath(window.location.pathname),
  });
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
  // Both events go through push() so they actually reach GA4 (a plain
  // dataLayer object is GTM format and gtag.js ignores it) and carry the
  // sanitised page_location instead of the private order URL.
  push("order_placed", params);
  push("purchase", params);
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
export function flushPendingPurchase(
  transactionId: string,
  paymentStatus?: string,
) {
  // A pending online purchase is reported only once payment is confirmed
  // PAID — never for PENDING/FAILED/CANCELLED, even if the order status
  // moved on for another reason.
  if (paymentStatus !== undefined && paymentStatus !== "PAID") return;
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(PENDING_PURCHASE_KEY);
    if (!raw) return;
    const order = JSON.parse(raw) as PlacedOrder;
    if (order.transactionId !== transactionId) return;
    // Returning from the payment provider is a fresh page load: wait until
    // the tag has run its config before marking the purchase sent, or a
    // quick exit could lose it while the dedupe flag says otherwise.
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (gaReady()) {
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
