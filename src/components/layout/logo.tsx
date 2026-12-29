import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** Ember mark — a stylised flame built from paths so it stays crisp at any size. */
export function EmberMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      <path
        d="M16 2c3.2 4.6 4.3 7.6 3.4 10.2 2.1-.6 3.4-2 4-4.3 2.7 3.4 4 7 4 10.6C27.4 25 22.3 30 16 30S4.6 25 4.6 18.5c0-4 1.5-7.4 4.4-10.3-.3 2.6.5 4.3 2.3 5.2-1.3-4 .2-7.8 4.7-11.4Z"
        fill="url(#ember-flame)"
      />
      <path
        d="M16 14.5c2 2.6 3 4.6 3 6.2 0 2-1.4 3.4-3 3.4s-3-1.4-3-3.4c0-1.6 1-3.6 3-6.2Z"
        fill="#F5F0E7"
        opacity="0.9"
      />
      <defs>
        <linearGradient id="ember-flame" x1="16" y1="2" x2="16" y2="30">
          <stop offset="0%" stopColor="#F51E32" />
          <stop offset="55%" stopColor="#D01326" />
          <stop offset="100%" stopColor="#A80E1E" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function Logo({
  className,
  withSlogan = false,
}: {
  className?: string;
  withSlogan?: boolean;
}) {
  return (
    <span className={cn("flex items-center gap-3", className)}>
      <span className="border-brand/35 bg-brand/10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border shadow-[inset_0_1px_0_rgba(248,242,231,0.12),0_10px_24px_-12px_rgba(245,30,50,0.8)]">
        <EmberMark className="h-6 w-6 drop-shadow-[0_0_10px_rgba(245,30,50,0.55)]" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-bone text-[1.7rem] tracking-tight">
          {BRAND.name}
        </span>{" "}
        {withSlogan ? (
          <span className="text-gold font-script mt-1 text-[0.95rem] leading-none">
            {BRAND.slogan}
          </span>
        ) : (
          <span className="text-gold mt-1 text-[0.68rem] font-bold tracking-[0.18em]">
            דימונה · כשר
          </span>
        )}
      </span>
    </span>
  );
}
