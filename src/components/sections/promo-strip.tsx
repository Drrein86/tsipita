import type { Promotion } from "@/lib/types";

export function PromoStrip({ promotions }: { promotions: Promotion[] }) {
  if (promotions.length === 0) return null;

  return (
    <section
      aria-label="מבצעים"
      className="border-y border-brand/30 bg-[linear-gradient(90deg,rgba(150,11,27,0.55),rgba(245,30,50,0.22)_50%,rgba(150,11,27,0.55))]"
    >
      <div className="section-shell flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:gap-6">
        {promotions.map((promotion) => (
          <div key={promotion.id} className="flex flex-wrap items-center gap-2.5">
            <span className="bg-bone text-brand-dark num rounded-full px-3 py-1 text-[0.85rem] font-black">
              {promotion.percentOff}% הנחה
            </span>
            <span className="text-bone font-bold">{promotion.title}</span>
            {promotion.description ? (
              <span className="text-ash text-[0.9rem]">
                {promotion.description}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
