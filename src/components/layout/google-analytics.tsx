"use client";

import Script from "next/script";
import { useEffect } from "react";

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * GA4 + conversion click tracking, dormant until NEXT_PUBLIC_GA_ID is set
 * in Vercel (no account is created or changed from code). Clicks on phone
 * and WhatsApp links and completed orders are pushed to dataLayer either
 * way, so Google Tag Manager can pick them up later without a code change.
 */
export function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const anchor = (event.target as HTMLElement).closest("a");
      if (!anchor) return;
      const href = anchor.getAttribute("href") ?? "";
      const name = href.startsWith("tel:")
        ? "phone_click"
        : /wa\.me|api\.whatsapp\.com/.test(href)
          ? "whatsapp_click"
          : href.startsWith("/checkout")
            ? "begin_checkout_click"
            : href.startsWith("/menu") || anchor.dataset.track === "order"
              ? "order_click"
              : null;
      if (!name) return;
      window.dataLayer = window.dataLayer ?? [];
      window.dataLayer.push({ event: name, link_url: href, page_path: location.pathname });
      window.gtag?.("event", name, { link_url: href });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!gaId) return null;
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId}');`}
      </Script>
    </>
  );
}

/** Fire once when the checkout page is reached. */
export function trackBeginCheckout() {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event: "begin_checkout", page_path: location.pathname });
  window.gtag?.("event", "begin_checkout");
}

/** Fire once when an order was placed (checkout success). */
export function trackOrderPlaced(total?: number) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer ?? [];
  window.dataLayer.push({ event: "order_placed", value: total, currency: "ILS" });
  window.gtag?.("event", "purchase", { value: total, currency: "ILS" });
}
