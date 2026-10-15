import { CURRENCY } from "@/lib/pricing";
import { cn } from "@/lib/utils";

/**
 * Renders an amount so the digits stay left-to-right inside RTL copy and the
 * shekel sign always lands after the number.
 */
export function Price({
  amount,
  className,
  prefix,
}: {
  amount: number;
  className?: string;
  /** e.g. "מ-" for a from-price on a menu card. */
  prefix?: string;
}) {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);

  return (
    <span className={cn("inline-flex items-baseline gap-1", className)}>
      {prefix ? <span className="text-ash text-[0.7em]">{prefix}</span> : null}
      <span className="num font-sans font-black">{text}</span>
      <span className="text-[0.75em] opacity-80">{CURRENCY}</span>
    </span>
  );
}
