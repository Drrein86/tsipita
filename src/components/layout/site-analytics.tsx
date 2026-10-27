"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Vercel Web Analytics: page views only, no cookies. The admin is never
 * tracked, and the private token in order-status links never leaves the browser.
 */
function scrub(event: BeforeSendEvent): BeforeSendEvent | null {
  const url = new URL(event.url);
  if (url.pathname.startsWith("/admin")) return null;
  url.search = "";
  url.pathname = url.pathname.replace(/^\/order\/[^/]+/, "/order/[token]");
  return { ...event, url: url.toString() };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={scrub} />;
}
