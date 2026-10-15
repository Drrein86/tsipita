import { cn } from "@/lib/utils";

/**
 * Hand-painted red marks from the printed menu, drawn as SVG so they stay
 * crisp at any size and cost nothing to load. Colour comes from `currentColor`.
 */

export function BrushStroke({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
    >
      <path
        fill="currentColor"
        d="M9 40c30-16 82-10 131-20 60-11 121 4 180-6 31-5 57 1 74 11 6 13-3 24 2 35-9 16-38 13-66 22-50 13-99-3-149 6-50 9-99-2-140 4-19 3-34-8-31-21-6-10 3-20-1-31z"
      />
      <path
        fill="currentColor"
        opacity=".55"
        d="M30 30c60-8 130-4 190-12 40-5 90 0 130 4-50 2-96 6-140 9-60 4-120 3-180-1zM60 82c50 4 110-2 170 1 34 2 70-1 104-6-36 9-76 13-116 13-55 0-110-2-158-8z"
      />
      <circle cx="392" cy="16" r="3.5" fill="currentColor" opacity=".7" />
      <circle cx="12" cy="88" r="2.5" fill="currentColor" opacity=".6" />
      <circle cx="380" cy="88" r="2" fill="currentColor" opacity=".5" />
    </svg>
  );
}

/** Rough underline that sits under a heading. */
export function BrushUnderline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 600 30"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("pointer-events-none", className)}
    >
      <path
        fill="currentColor"
        d="M4 16c60-9 140-11 220-9 90 2 180-4 268-2 40 1 76 3 104 7-4 6-30 7-60 8-96 4-190 1-286 5-80 3-160 3-240 0-6-2-8-6-6-9z"
      />
      <path
        fill="currentColor"
        opacity=".5"
        d="M40 24c80 2 170-2 250 0 70 2 150 0 220-3-60 7-140 9-220 9-90 0-170-2-250-6z"
      />
    </svg>
  );
}

/** Full-width torn red line between sections. */
export function BrushDivider({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1200 24"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("pointer-events-none h-3 w-full", className)}
    >
      <path
        fill="currentColor"
        d="M0 13c90-6 190-3 290-5 120-2 230 3 350 0 130-4 250 1 370-2 70-2 130 0 190 3v4c-80 3-150 1-230 3-120 3-240-1-360 2-110 3-220-1-330 1-100 2-190 3-280-1z"
      />
      <path
        fill="currentColor"
        opacity=".45"
        d="M120 7c80-2 160 0 240-2 60-1 120 1 180 0-70 3-140 5-210 5-70 1-140 0-210-3zM700 19c90 1 180-1 270-3 40-1 80 0 120 2-60 3-130 5-200 5-60 0-130-1-190-4z"
      />
    </svg>
  );
}

/** Small flame used as a section mark. */
export function FlameMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 32" aria-hidden="true" className={cn("pointer-events-none", className)}>
      <path
        fill="currentColor"
        d="M12 1c1 6 7 9 8 16 1 7-4 13-8 14-5 0-9-5-9-11 0-4 2-7 4-9 0 3 1 5 3 6-1-5 0-11 2-16z"
      />
      <path fill="#0b0a09" opacity=".55" d="M12 18c1 3 4 4 4 8 0 2-2 4-4 4s-4-2-4-4c0-2 1-3 2-4 0 1 1 2 2 2 0-2-1-4 0-6z" />
    </svg>
  );
}

/** Section eyebrow: flame + small caps label, from the menu's section headers. */
export function SectionMark({ label, className }: { label: string; className?: string }) {
  return (
    <p className={cn("text-brand mb-3 flex items-center gap-2 text-[0.72rem] font-black tracking-[0.3em] uppercase", className)}>
      <FlameMark className="h-4 w-3" />
      {label}
    </p>
  );
}
