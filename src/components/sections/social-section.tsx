import { InstagramIcon, TiktokIcon } from "@/components/ui/icons";
import { Reveal } from "@/components/ui/reveal";
import type { Review, SiteSettings } from "@/lib/types";

function Stars({ rating }: { rating: number }) {
  return (
    <span
      className="text-brand flex gap-0.5"
      aria-label={`דירוג ${rating} מתוך 5`}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <svg
          key={index}
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="h-4 w-4"
          fill={index < rating ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.4"
        >
          <path d="M10 2.5l2.3 4.9 5.2.7-3.8 3.7.9 5.2L10 14.6l-4.6 2.4.9-5.2L2.5 8.1l5.2-.7L10 2.5Z" />
        </svg>
      ))}
    </span>
  );
}

/**
 * Renders reviews only when the owner published real ones, and social links
 * only when the accounts are actually configured.
 */
export function SocialSection({
  reviews,
  settings,
}: {
  reviews: Review[];
  settings: SiteSettings;
}) {
  const socials = [
    settings.instagramUrl
      ? {
          href: settings.instagramUrl,
          label: "Instagram",
          Icon: InstagramIcon,
        }
      : null,
    settings.tiktokUrl
      ? { href: settings.tiktokUrl, label: "TikTok", Icon: TiktokIcon }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  if (reviews.length === 0 && socials.length === 0) return null;

  return (
    <section
      aria-labelledby="social-heading"
      className="bg-grain relative overflow-hidden py-20 sm:py-24"
    >
      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <Reveal>
          <p className="text-brand mb-2 text-[0.72rem] font-black tracking-[0.3em] uppercase">
            Community
          </p>
          <h2
            id="social-heading"
            className="text-bone text-[clamp(2rem,6vw,3.25rem)] leading-none"
          >
            {reviews.length > 0 ? "מה אומרים עלינו" : "עקבו אחרינו"}
          </h2>
        </Reveal>

        {reviews.length > 0 ? (
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review, index) => (
              <Reveal as="li" key={review.id} delay={index * 0.08}>
                <figure className="border-bone/10 bg-ink/70 flex h-full flex-col gap-4 rounded-[var(--radius-card)] border p-6">
                  {review.rating ? <Stars rating={review.rating} /> : null}
                  <blockquote className="text-bone flex-1 leading-relaxed">
                    {review.body}
                  </blockquote>
                  <figcaption className="text-ash text-[0.85rem] font-semibold">
                    {review.author}
                    {review.source ? (
                      <span className="text-ash/60"> · {review.source}</span>
                    ) : null}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </ul>
        ) : null}

        {socials.length > 0 ? (
          <Reveal delay={0.15}>
            <div className="mt-10 flex flex-wrap gap-3">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-bone/20 text-bone hover:border-brand hover:bg-brand/10 inline-flex items-center gap-2.5 rounded-full border px-5 py-3 font-bold transition-colors"
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </a>
              ))}
            </div>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
