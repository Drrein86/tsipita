import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/brand";

/**
 * Public pages are open to search engines and AI answer engines alike;
 * only private flows (admin, cart, checkout, order tracking, API) are closed.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = ["/admin", "/checkout", "/cart", "/order", "/api"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-SearchBot",
          "PerplexityBot",
          "Google-Extended",
          "Bingbot",
          "Applebot",
        ],
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
