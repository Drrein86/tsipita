import Link from "next/link";

import { DishImage } from "@/components/menu/dish-image";
import { JsonLd } from "@/components/seo/json-ld";
import { OrderDishButton } from "@/components/seo/order-dish-button";
import { ButtonLink } from "@/components/ui/button";
import { Price } from "@/components/ui/price";
import { BRAND, SITE_URL } from "@/lib/brand";
import { categoryCopy, dishCopyFor } from "@/lib/seo-copy";
import {
  absoluteImageUrl,
  CATEGORY_ROUTES,
  DISH_ROUTES,
  PRIMARY_CATEGORY,
  categoryPublicPath,
  dishPath,
  dishPublicPath,
  type SeoMatch,
} from "@/lib/seo-routes";
import {
  dishFromPrice,
  groupsFor,
  hasPriceRange,
  mealsForDish,
} from "@/lib/pricing";
import { toInternationalPhone } from "@/lib/utils";
import type { Dish, MenuData, SiteSettings } from "@/lib/types";

function crumbs(items: { name: string; path?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      ...(item.path ? { item: `${SITE_URL}${item.path}` } : {}),
    })),
  };
}

function offerFor(dish: Dish) {
  const prices = dish.variants.map((variant) => variant.price).filter((price) => Number.isFinite(price) && price > 0);
  if (prices.length === 0) return undefined;
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const availability = dish.isAvailable
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";

  if (low === high) {
    return {
      "@type": "Offer",
      priceCurrency: "ILS",
      price: low,
      availability,
    };
  }

  return {
    "@type": "AggregateOffer",
    priceCurrency: "ILS",
    lowPrice: low,
    highPrice: high,
    availability,
  };
}

function menuItem(dish: Dish, path: string | null) {
  return {
    "@type": "MenuItem",
    name: dish.name,
    ...(dish.description ? { description: dish.description } : {}),
    ...(absoluteImageUrl(dish.imageUrl) ? { image: absoluteImageUrl(dish.imageUrl) } : {}),
    ...(path ? { url: `${SITE_URL}${path}` } : {}),
    ...(offerFor(dish) ? { offers: offerFor(dish) } : {}),
  };
}

function ContactBlock({ settings }: { settings: SiteSettings }) {
  const address = [settings.street, settings.city].filter(Boolean).join(", ");
  if (!address && !settings.phone) return null;

  return (
    <section className="card-surface mt-12 p-6 sm:p-8">
      <h2 className="display-title text-3xl sm:text-4xl">איפה מוצאים אותנו</h2>
      {address ? <p className="text-ash mt-3 text-lg">{address}</p> : null}
      {settings.phone ? (
        <p className="mt-2">
          <a
            href={`tel:${toInternationalPhone(settings.phone)}`}
            className="text-bone num text-lg font-bold underline-offset-4 hover:underline"
          >
            {settings.phone}
          </a>
        </p>
      ) : null}
    </section>
  );
}

function CrumbNav({ items }: { items: { name: string; path?: string }[] }) {
  return (
    <nav aria-label="פירורי לחם" className="text-ash mb-6 text-sm">
      <ol className="flex flex-wrap items-center gap-2">
        {items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="flex items-center gap-2">
            {index > 0 ? <span aria-hidden="true">/</span> : null}
            {item.path ? (
              <Link href={item.path} className="hover:text-bone">
                {item.name}
              </Link>
            ) : (
              <span className="text-bone">{item.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function DishFacts({ dish, menu }: { dish: Dish; menu: MenuData }) {
  const groups = groupsFor(menu, dish.optionGroupIds)
    .map((group) => ({
      ...group,
      options: group.options.filter((option) => option.isAvailable),
    }))
    .filter((group) => group.options.length > 0);
  const meals = mealsForDish(menu, dish.id);
  const ranged = hasPriceRange(dish.variants);

  return (
    <div className="mt-8 space-y-8">
      <section>
        <h2 className="display-title text-3xl sm:text-4xl">מחיר</h2>
        <p className="text-ash mt-3">
          {ranged ? "המחיר משתנה לפי הבחירה." : "מחיר המנה כפי שהוא שמור בתפריט."}
        </p>
        <ul className="mt-4 space-y-2">
          {dish.variants.map((variant) => (
            <li key={variant.id} className="flex items-baseline justify-between gap-4">
              <span className="text-bone">{variant.label}</span>
              <Price amount={variant.price} className="text-brand-text text-xl" />
            </li>
          ))}
        </ul>
      </section>

      {groups.length > 0 ? (
        <section>
          <h2 className="display-title text-3xl sm:text-4xl">אפשר להתאים</h2>
          <div className="mt-4 space-y-5">
            {groups.map((group) => (
              <div key={group.id}>
                <h3 className="text-bone text-xl">{group.name}</h3>
                {group.description ? (
                  <p className="text-ash mt-1 text-sm">{group.description}</p>
                ) : null}
                <ul className="text-ash mt-2 flex flex-wrap gap-2">
                  {group.options.map((option) => (
                    <li
                      key={option.id}
                      className="border-bone/15 bg-bone/[0.04] rounded-full border px-3.5 py-1.5 text-sm font-semibold"
                    >
                      {option.label}
                      {option.price > 0 ? (
                        <span className="text-smoke-gold">
                          {" "}
                          · <Price amount={option.price} className="text-sm" />
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {meals.length > 0 ? (
        <section>
          <h2 className="display-title text-3xl sm:text-4xl">ארוחה</h2>
          <ul className="mt-3 space-y-2">
            {meals.map((meal) => (
              <li key={meal.id} className="text-ash">
                <span className="text-bone font-bold">{meal.name}</span>
                {meal.description ? ` — ${meal.description}` : ""} תוספת{" "}
                <Price amount={meal.price} className="text-brand-text" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function CatalogPage({
  match,
  menu,
  settings,
}: {
  match: SeoMatch;
  menu: MenuData;
  settings: SiteSettings;
}) {
  if (match.kind === "category") return <CategoryView match={match} menu={menu} settings={settings} />;
  return <DishView match={match} menu={menu} settings={settings} />;
}

function CategoryView({
  match,
  menu,
  settings,
}: {
  match: Extract<SeoMatch, { kind: "category" }>;
  menu: MenuData;
  settings: SiteSettings;
}) {
  const copy = categoryCopy(match.slug);
  if (!copy) return null;
  const dishes = match.dishIds
    .map((id) => menu.dishes.find((dish) => dish.id === id))
    .filter((dish): dish is Dish => Boolean(dish && dish.isAvailable && dish.variants.length > 0));
  const trail = [
    { name: BRAND.name, path: "/" },
    { name: "התפריט", path: "/menu" },
    { name: copy.h1 },
  ];
  const address = [settings.street, settings.city].filter(Boolean).join(", ");
  const faqs = [
    {
      q: `מה יש ב${match.label}?`,
      a:
        dishes.length > 0
          ? dishes.map((dish) => dish.name).join(", ") + "."
          : "כרגע אין מנות זמינות בקטגוריה הזו. אפשר לראות את שאר התפריט.",
    },
    {
      q: "איפה מזמינים?",
      a: [
        address ? `המיקום: ${address}.` : null,
        settings.phone ? `אפשר להתקשר ל-${settings.phone}.` : null,
        "ההזמנה עצמה נעשית מהתפריט באתר.",
      ]
        .filter(Boolean)
        .join(" "),
    },
  ];

  return (
    <article className="section-shell pt-12 pb-20 sm:pt-16">
      <JsonLd data={crumbs(trail)} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Menu",
          name: copy.h1,
          url: `${SITE_URL}${categoryPublicPath(match.slug)}`,
          hasMenuItem: dishes.map((dish) => menuItem(dish, dishPath(dish))),
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        }}
      />
      <CrumbNav items={trail} />
      <p className="eyebrow">ציפיתה דימונה · כשר</p>
      <h1 className="display-title mt-3 max-w-4xl text-[clamp(2.6rem,8vw,4.6rem)]">
        {copy.h1}
      </h1>
      <p className="text-bone mt-6 max-w-2xl text-lg leading-relaxed">{copy.intro}</p>
      <p className="text-ash mt-4 max-w-2xl leading-relaxed">{copy.detail}</p>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/menu" size="lg">
          לתפריט המלא
        </ButtonLink>
        <ButtonLink href="/#location" variant="outline" size="lg">
          מיקום וטלפון
        </ButtonLink>
      </div>

      <section className="mt-12">
        <h2 className="display-title text-3xl sm:text-4xl">מה יש בקטגוריה</h2>
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {dishes.map((dish) => {
            const href = dishPath(dish);
            const ranged = hasPriceRange(dish.variants);
            return (
              <li
                key={dish.id}
                className="card-surface flex flex-col overflow-hidden"
              >
                <div className="relative aspect-[4/3]">
                  <DishImage
                    src={dish.imageUrl}
                    alt={dish.description ? `${dish.name}. ${dish.description}` : dish.name}
                    // Grid: 1 col, 2 from sm, 3 from lg, gap-6 inside the
                    // 80rem shell (padding 40/48/64px).
                    sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) calc(50vw - 36px), (max-width: 1279px) calc(33.33vw - 37px), 389px"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <h3 className="text-bone text-2xl leading-tight">
                    {href ? (
                      <Link href={href} className="hover:text-brand-text">
                        {dish.name}
                      </Link>
                    ) : (
                      dish.name
                    )}
                  </h3>
                  {dish.description ? <p className="text-ash text-sm">{dish.description}</p> : null}
                  <p>
                    <Price
                      amount={dishFromPrice(dish.variants)}
                      prefix={ranged ? "החל מ-" : undefined}
                      className="text-brand-text text-xl"
                    />
                  </p>
                  {dish.variants.length > 1 ? (
                    <p className="text-smoke-gold text-sm">
                      {dish.variants.map((variant) => variant.label).join(" · ")}
                    </p>
                  ) : null}
                  <div className="mt-auto flex flex-wrap gap-2 pt-2">
                    {href ? (
                      <ButtonLink href={href} variant="outline" size="sm">
                        לעמוד המנה
                      </ButtonLink>
                    ) : null}
                    {dish.isAvailable ? (
                      <OrderDishButton dishId={dish.id} size="sm">
                        להזמנה
                      </OrderDishButton>
                    ) : (
                      <p className="text-ash text-sm">לא זמין להזמנה כרגע</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="display-title text-3xl sm:text-4xl">שאלות קצרות</h2>
        <dl className="mt-4 space-y-4">
          {faqs.map((faq) => (
            <div key={faq.q}>
              <dt className="text-bone font-bold">{faq.q}</dt>
              <dd className="text-ash mt-1">{faq.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <ContactBlock settings={settings} />
    </article>
  );
}

function DishView({
  match,
  menu,
  settings,
}: {
  match: Extract<SeoMatch, { kind: "dish" }>;
  menu: MenuData;
  settings: SiteSettings;
}) {
  const dish = menu.dishes.find((item) => item.id === match.dishId);
  if (!dish) return null;
  const copy = dishCopyFor(dish);

  const primarySlug = PRIMARY_CATEGORY[dish.id];
  const primary = CATEGORY_ROUTES.find((route) => route.slug === primarySlug);
  const primaryPath = primary ? categoryPublicPath(primary.slug) : "/menu";
  const trail = [
    { name: BRAND.name, path: "/" },
    { name: "התפריט", path: "/menu" },
    ...(primary ? [{ name: primary.label, path: primaryPath }] : []),
    { name: dish.name },
  ];
  const peerIds = [
    ...new Set(
      CATEGORY_ROUTES.filter((route) =>
        (route.dishIds as readonly string[]).includes(dish.id),
      ).flatMap((route) =>
        route.dishIds.filter((id) => id !== dish.id && dishPublicPath(id)),
      ),
    ),
  ];
  const similarIds = [
    ...peerIds,
    ...DISH_ROUTES.map((route) => route.id).filter(
      (id) => id !== dish.id && !peerIds.includes(id),
    ),
  ];
  const address = [settings.street, settings.city].filter(Boolean).join(", ");
  const dishFaqs = [
    {
      q: `איפה מזמינים ${dish.name} בדימונה?`,
      a: `בציפיתה${address ? `, ${address}` : ""}. אפשר להזמין מהאתר, לאסוף מהמסעדה או להזמין משלוח בדימונה${settings.phone ? `, וגם בטלפון ${settings.phone}` : ""}.`,
    },
    {
      q: `כמה עולה ${dish.name} בציפיתה?`,
      a: `המחיר מופיע בעמוד הזה ומתעדכן מהתפריט. משלוח בדימונה עולה ₪20 ומינימום ההזמנה למשלוח הוא ₪50.`,
    },
    {
      q: "מתי ציפיתה פתוחה?",
      a: "ראשון עד חמישי 11:00–02:00, שישי 11:00–16:00, שבת סגור ומוצאי שבת 19:00–02:00.",
    },
  ];
  const similar = similarIds
    .map((id) => menu.dishes.find((item) => item.id === id))
    .filter((item): item is Dish => Boolean(item))
    .slice(0, 4);

  return (
    <article className="section-shell pt-12 pb-20 sm:pt-16">
      <JsonLd data={crumbs(trail)} />
      <JsonLd data={{ "@context": "https://schema.org", ...menuItem(dish, `/menu/${match.slug}`) }} />
      <CrumbNav items={trail} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="relative aspect-[4/3] overflow-hidden rounded-[var(--radius-card)]">
          <DishImage
            src={dish.imageUrl}
            alt={dish.description ? `${dish.name}. ${dish.description}` : dish.name}
            // Full shell width below lg; the 1.1fr column of the
            // 1.1fr/0.9fr grid (gap-8) above it. This page's one LCP image.
            sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) calc(100vw - 48px), (max-width: 1279px) calc(55vw - 53px), 651px"
            priority
          />
        </div>
        <div>
          <p className="text-brand-text text-sm font-black tracking-[0.25em] uppercase">{BRAND.name}</p>
          <h1 className="display-title mt-2 text-[clamp(2.8rem,8vw,5rem)]">
            {copy.h1}
          </h1>
          <p className="text-bone mt-5 text-lg leading-relaxed">{copy.intro}</p>
          {dish.description ? (
            <p className="text-ash mt-3 leading-relaxed">{dish.description}</p>
          ) : null}
          <p className="text-ash mt-3 leading-relaxed">{copy.detail}</p>
          <p className="mt-5">
            <Price
              amount={dishFromPrice(dish.variants)}
              prefix={hasPriceRange(dish.variants) ? "החל מ-" : undefined}
              className="text-brand-text text-3xl"
            />
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {dish.isAvailable ? (
              <OrderDishButton dishId={dish.id} size="lg">
                בא לי ביס!
              </OrderDishButton>
            ) : (
              <p className="text-ash">המנה לא זמינה להזמנה כרגע.</p>
            )}
            <ButtonLink href={primaryPath} variant="outline" size="lg">
              {primary ? primary.label : "לתפריט"}
            </ButtonLink>
          </div>
        </div>
      </div>


      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: dishFaqs.map((faq) => ({
            "@type": "Question",
            name: faq.q,
            acceptedAnswer: { "@type": "Answer", text: faq.a },
          })),
        }}
      />
      <DishFacts dish={dish} menu={menu} />

      <section className="mt-12">
        <h2 className="display-title text-3xl sm:text-4xl">שאלות על {dish.name}</h2>
        <dl className="mt-4 space-y-4">
          {dishFaqs.map((faq) => (
            <div key={faq.q}>
              <dt className="text-bone font-bold">{faq.q}</dt>
              <dd className="text-ash mt-1">{faq.a}</dd>
            </div>
          ))}
        </dl>
        <ul aria-label="עוד על אוכל בדימונה" className="mt-6 flex flex-wrap gap-2">
          <li><Link href="/dimona/food-delivery" className="chip hover:border-brand/60">משלוחים בדימונה</Link></li>
          <li><Link href="/dimona/restaurants" className="chip hover:border-brand/60">מסעדות בדימונה</Link></li>
          <li><Link href="/dimona/open-late" className="chip hover:border-brand/60">אוכל עד 02:00 בדימונה</Link></li>
          <li><Link href="/menu" className="chip hover:border-brand/60">התפריט המלא</Link></li>
        </ul>
      </section>

      {similar.length > 0 ? (
        <section className="mt-12">
          <h2 className="display-title text-3xl sm:text-4xl">מנות קרובות</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {similar.map((item) => {
              const href = dishPath(item);
              if (!href) return null;
              return (
                <li key={item.id}>
                  <Link
                    href={href}
                    className="border-bone/15 text-bone hover:border-brand rounded-full border px-4 py-2 text-sm font-bold"
                  >
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <p className="mt-8">
        <Link href="/menu" className="text-smoke-gold font-bold underline-offset-4 hover:underline">
          לתפריט המלא
        </Link>
      </p>
      <ContactBlock settings={settings} />
    </article>
  );
}
