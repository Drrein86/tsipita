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
}: {
  src: string | null;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          "surface-stone flex h-full w-full items-center justify-center",
          className,
        )}
      >
        <span className="flex flex-col items-center gap-2 opacity-50">
          <EmberMark className="h-8 w-8" />
          <span className="text-ash font-script text-xl leading-none">
            {alt}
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
