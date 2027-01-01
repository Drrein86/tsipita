import dynamic from "next/dynamic";
import { headers } from "next/headers";

/** Closed until the cart opens, so its code stays out of the first bundle. */
const CartDrawer = dynamic(() =>
  import("@/components/cart/cart-drawer").then((mod) => mod.CartDrawer),
);
import { StickyCartBar } from "@/components/cart/sticky-cart-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader, type NavPreview } from "@/components/layout/site-header";
import { MenuProvider } from "@/components/menu/menu-provider";
import { RestaurantSchema } from "@/components/seo/restaurant-schema";
import { activePromotion } from "@/lib/pricing";
import { getPublicMenu, getSettings } from "@/lib/store";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [menu, settings, requestHeaders] = await Promise.all([getPublicMenu(), getSettings(), headers()]);

  // Real price range for the restaurant schema, from the dishes on sale.
  const prices = menu.dishes
    .filter((dish) => dish.isAvailable)
    .flatMap((dish) => dish.variants.map((variant) => variant.price))
    .filter((price) => Number.isFinite(price) && price > 0);
  const priceRange =
    prices.length > 0 ? `₪${Math.min(...prices)}–₪${Math.max(...prices)}` : undefined;

  const previews: NavPreview[] = menu.dishes
    .filter((dish) => dish.badges.length > 0 && dish.imageUrl)
    .slice(0, 4)
    .map((dish) => ({
      id: dish.id,
      name: dish.name,
      imageUrl: dish.imageUrl,
      href: `/menu#category-${dish.categoryId}`,
    }));

  return (
    <MenuProvider menu={menu}>
      <SiteHeader previews={previews} announcement={settings.announcement} phone={settings.phone} />
      {/* min-h reserves a full screen so the footer never jumps (CLS),
          without a loading.tsx streaming boundary — that boundary sent
          200 before notFound() could return a real 404. */}
      <main id="main" tabIndex={-1} className="min-h-[100svh] flex-1 outline-none">
        {children}
      </main>
      <SiteFooter settings={settings} />
      <CartDrawer settings={settings} promotion={activePromotion(menu.promotions)} />
      <StickyCartBar />
      <RestaurantSchema
        settings={settings}
        pathname={requestHeaders.get("x-pathname") ?? "/"}
        priceRange={priceRange}
      />
    </MenuProvider>
  );
}
