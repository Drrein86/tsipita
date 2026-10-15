import type { Promotion } from "@/lib/types";

export function PromoStrip({ promotions }: { promotions: Promotion[] }) {
  if (promotions.length === 0) return null;

  return (
    <section
      aria-label="מבצעים"
      className="border-brand/25 bg-brand/10 border-y"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:gap-6 sm:px-6 lg:px-8">
        {promotions.map((promotion) => (
          <div key={promotion.id} className="flex items-baseline gap-2">
            <span className="bg-brand text-bone num rounded-full px-2.5 py-1 text-[0.8rem] font-black">
              {promotion.percentOff}%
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
