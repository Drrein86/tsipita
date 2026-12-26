import { ButtonLink } from "@/components/ui/button";
import { BagIcon } from "@/components/ui/icons";

/* The cart lives in the browser, so the server can't know what's in it. Both
   the loading panel and the empty panel are held to the same height, otherwise
   hydration pushes the rest of the page down and costs layout shift. */
const PANEL_HEIGHT = "min-h-[21rem]";

export function CartSkeleton({ label }: { label: string }) {
  return (
    <div
      className={`card-surface animate-pulse ${PANEL_HEIGHT}`}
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
      className={`card-surface flex flex-col items-center justify-center gap-5 px-6 py-16 text-center ${PANEL_HEIGHT}`}
    >
      <span className="border-bone/12 bg-bone/[0.04] text-gold flex h-24 w-24 items-center justify-center rounded-full border">
        <BagIcon className="h-11 w-11" />
      </span>
      <div>
        <h2 className="font-display text-bone text-3xl">{title}</h2>
        <p className="text-ash mt-2">{body}</p>
      </div>
      <ButtonLink href="/menu" size="lg">
        לתפריט שלנו
      </ButtonLink>
    </div>
  );
}
