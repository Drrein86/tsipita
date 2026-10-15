import { ButtonLink } from "@/components/ui/button";
import { BagIcon } from "@/components/ui/icons";

/* The cart lives in the browser, so the server can't know what's in it. Both
   the loading panel and the empty panel are held to the same height, otherwise
   hydration pushes the rest of the page down and costs layout shift. */
const PANEL_HEIGHT = "min-h-[21rem]";

export function CartSkeleton({ label }: { label: string }) {
  return (
    <div
      className={`border-bone/10 bg-ink/50 animate-pulse rounded-[var(--radius-card)] border ${PANEL_HEIGHT}`}
      aria-busy="true"
      aria-label={label}
    />
  );
}

export function EmptyCartPanel({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div
      className={`border-bone/10 bg-ink/50 flex flex-col items-center justify-center gap-5 rounded-[var(--radius-card)] border px-6 py-16 text-center ${PANEL_HEIGHT}`}
    >
      <BagIcon className="text-ash/40 h-16 w-16" />
      <div>
        <h2 className="text-bone text-2xl">{title}</h2>
        <p className="text-ash mt-2">{body}</p>
      </div>
      <ButtonLink href="/menu" size="lg">
        לתפריט שלנו
      </ButtonLink>
    </div>
  );
}
