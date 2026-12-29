import { headers } from "next/headers";

import { CartDrawer } from "@/components/cart/cart-drawer";
import { StickyCartBar } from "@/components/cart/sticky-cart-bar";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader, type NavPreview } from "@/components/layout/site-header";
import { MenuProvider } from "@/components/menu/menu-provider";
import { RestaurantSchema } from "@/components/seo/restaurant-schema";
import { activePromotion } from "@/lib/pricing";
import { getPublicMenu, getSettings } from "@/lib/store";

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const [menu, settings, requestHeaders] = await Promise.all([getPublicMenu(), getSettings(), headers()]);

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
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} />
      <CartDrawer settings={settings} promotion={activePromotion(menu.promotions)} />
      <StickyCartBar />
      <RestaurantSchema settings={settings} pathname={requestHeaders.get("x-pathname") ?? "/"} />
    </MenuProvider>
  );
}
