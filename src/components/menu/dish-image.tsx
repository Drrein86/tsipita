import Image from "next/image";

import { EmberMark } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

/**
 * Dish photo with a branded fallback, so a dish without a picture still looks
 * deliberate instead of broken.
 */
export function DishImage({
  src,
  alt,
  sizes,
  className,
  priority = false,
  label,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  /** Short name for the branded placeholder when there is no photo. */
  label?: string;
}) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden",
          "bg-[radial-gradient(90%_90%_at_50%_110%,rgba(245,30,50,0.35),transparent_65%),radial-gradient(70%_60%_at_80%_0%,rgba(205,169,110,0.16),transparent_60%),linear-gradient(165deg,#241c16,#100d0b)]",
          className,
        )}
      >
        <span
          aria-hidden="true"
          className="border-bone/10 absolute h-[130%] aspect-square rounded-full border"
        />
        <span
          aria-hidden="true"
          className="border-gold/15 absolute h-[95%] aspect-square rounded-full border"
        />
        <span className="relative flex flex-col items-center gap-2.5 px-4 text-center">
          <EmberMark className="h-10 w-10 drop-shadow-[0_0_16px_rgba(245,30,50,0.6)]" />
          <span className="font-display text-bone text-2xl leading-tight">
            {label ?? alt.split(".")[0]}
          </span>
          <span className="text-gold text-[0.7rem] font-bold tracking-[0.2em]">
            ציפיתה · דימונה
          </span>
        </span>
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      className={cn("bg-ink-soft object-cover", className)}
    />
  );
}
