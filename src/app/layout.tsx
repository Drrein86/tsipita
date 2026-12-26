import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Amatic_SC, Gveret_Levin, Heebo, Rubik_Dirt, Rubik_Wet_Paint, Suez_One } from "next/font/google";

import { BRAND, SITE_URL } from "@/lib/brand";
import { CartProvider } from "@/components/cart/cart-provider";
import { SiteAnalytics } from "@/components/layout/site-analytics";

import "./globals.css";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-heebo",
  display: "swap",
});

const suez = Suez_One({
  subsets: ["hebrew", "latin"],
  weight: "400",
  variable: "--font-suez",
  display: "swap",
});

const amatic = Amatic_SC({
  subsets: ["hebrew", "latin"],
  weight: ["400", "700"],
  variable: "--font-amatic",
  display: "swap",
  preload: false,
});

const rubikDirt = Rubik_Dirt({
  subsets: ["hebrew", "latin"],
  weight: "400",
  variable: "--font-rubik-dirt",
  display: "swap",
});

const rubikWetPaint = Rubik_Wet_Paint({
  subsets: ["hebrew", "latin"],
  weight: "400",
  variable: "--font-graffiti",
  display: "swap",
});

const gveret = Gveret_Levin({
  subsets: ["hebrew", "latin"],
  weight: "400",
  variable: "--font-gveret",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${BRAND.name} — ${BRAND.slogan}`,
    template: `%s | ${BRAND.name}`,
  },
  description:
    "ציפיתה — מסעדת בשרים בדימונה. המבורגר, כריכים ובשר על האש. הזמנה אונליין לאיסוף עצמי.",
  applicationName: BRAND.name,
  keywords: [
    "ציפיתה",
    "כריכי בשר",
    "אוכל רחוב",
    "בשר על האש",
    "שניצל",
    "פרגית",
    "אסאדו",
    "אנטריקוט",
    "המבורגר",
  ],
  openGraph: {
    type: "website",
    locale: "he_IL",
    siteName: BRAND.name,
    title: `${BRAND.name} — ${BRAND.slogan}`,
    description: BRAND.heroSubtitle,
    images: [
      {
        url: "/images/hero-sandwich.jpg",
        width: 1024,
        height: 576,
        alt: "כריך בשר על האש של ציפיתה",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — ${BRAND.slogan}`,
    description: BRAND.heroSubtitle,
    images: ["/images/hero-sandwich.jpg"],
  },
  robots: { index: true, follow: true },
  formatDetection: { telephone: true },
};

export const viewport: Viewport = {
  themeColor: "#0B0A09",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page carries this request's CSP nonce, so none can be prerendered.
  await connection();
  return (
    <html
      lang="he"
      dir="rtl"
      className={`${heebo.variable} ${suez.variable} ${amatic.variable} ${rubikDirt.variable} ${rubikWetPaint.variable} ${gveret.variable} h-full antialiased`}
    >
      <body className="bg-coal text-bone flex min-h-full flex-col">
        <CartProvider>
          <a
            href="#main"
            className="bg-brand text-bone focus:ring-bone sr-only rounded-full px-4 py-2 text-sm font-bold focus:not-sr-only focus:fixed focus:top-4 focus:right-4 focus:z-[100]"
          >
            דלג לתוכן הראשי
          </a>
          {children}
        </CartProvider>
        {/* The collector only exists on Vercel; elsewhere the script would 404. */}
        {process.env.VERCEL ? <SiteAnalytics /> : null}
      </body>
    </html>
  );
}
