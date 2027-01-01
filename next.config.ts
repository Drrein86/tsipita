import type { NextConfig } from "next";

/** CSP is set per request in src/proxy.ts (it needs a nonce). */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const PRIVATE = [
  { key: "Cache-Control", value: "private, no-store" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return {
      // No-cheese hamburger photo served from base64 data until the binary
      // image can be uploaded to the repo (see src/lib/dish-hamburger-data.ts).
      beforeFiles: [
        { source: "/images/dish-hamburger.jpg", destination: "/dish-hamburger-image" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      { source: "/dimona", destination: "/dimona/restaurants", permanent: true },
      { source: "/menu/hamburger", destination: "/menu/burger", permanent: true },
      { source: "/menu/burgers", destination: "/menu/burger", permanent: true },
      { source: "/menu/pargiyot", destination: "/menu/pargit", permanent: true },
      { source: "/menu/arayes", destination: "/menu/arais", permanent: true },
      { source: "/delivery", destination: "/dimona/food-delivery", permanent: true },
      { source: "/mishlohim", destination: "/dimona/food-delivery", permanent: true },
      { source: "/about", destination: "/dimona/tzifita", permanent: true },
      { source: "/contact", destination: "/dimona/tzifita", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/admin/:path*", headers: PRIVATE },
      { source: "/order/:path*", headers: [...PRIVATE, { key: "Referrer-Policy", value: "no-referrer" }] },
      { source: "/api/:path*", headers: PRIVATE },
      { source: "/images/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] },
    ];
  },
  serverExternalPackages: ["@prisma/client"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // 60 for the smoke overlays (soft, blended away), 75 for menu thumbnails,
    // 82 for the hero and story photographs where the difference shows.
    qualities: [60, 75, 82],
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
    ],
  },
  experimental: {
    optimizePackageImports: ["motion"],
  },
};

export default nextConfig;
