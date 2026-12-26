import type { MetadataRoute } from "next";

import { BRAND } from "@/lib/brand";

/** Installable-app manifest: "add to home screen" gets the brand, not a screenshot. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name} דימונה`,
    short_name: BRAND.name,
    description: "מסעדת בשרים בדימונה — המבורגר, כריכים ובשר על האש. הזמנה אונליין.",
    lang: "he",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0a09",
    theme_color: "#0b0a09",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/images/hero-burger.jpg", sizes: "1024x935", type: "image/jpeg", purpose: "any" },
    ],
  };
}
