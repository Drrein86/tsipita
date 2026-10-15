import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * Drifting smoke built from two real smoke photographs shot on black. Screen
 * blending drops the black, so only the smoke remains. Each layer moves on its
 * own path, speed and opacity cycle, which keeps it from looking like a loop.
 *
 * Only transform and opacity animate (no layout work), the images are tiny
 * and lazy, phones get a single layer, and reduced-motion freezes it.
 */
const LAYERS = [
  { src: "/images/smoke-a.jpg", className: "smoke-rise", style: "start-[-10%] bottom-[-15%] w-[75%]" },
  { src: "/images/smoke-b.jpg", className: "smoke-drift", style: "end-[-20%] top-[10%] w-[90%] max-sm:hidden" },
  { src: "/images/smoke-a.jpg", className: "smoke-curl", style: "end-[5%] bottom-[-25%] w-[55%] -scale-x-100 max-md:hidden" },
] as const;

export function Smoke({
  className,
  intensity = 1,
  layers = 3,
}: {
  className?: string;
  /** Overall opacity multiplier, 0-1. */
  intensity?: number;
  layers?: 1 | 2 | 3;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      style={{ opacity: intensity }}
    >
      {LAYERS.slice(0, layers).map((layer, index) => (
        <div key={index} className={cn("absolute aspect-video mix-blend-screen", layer.style)}>
          <div className={cn("relative h-full w-full", layer.className)}>
            <Image
              src={layer.src}
              alt=""
              fill
              sizes="(max-width: 768px) 90vw, 70vw"
              quality={60}
              className="object-cover"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Slow-breathing red ember light, like coals under the grill. */
export function EmberLight({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="ember-breathe absolute -bottom-1/3 start-1/2 aspect-square w-[110vw] max-w-[1100px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(245,30,50,0.26)_0%,rgba(168,14,30,0.12)_38%,transparent_68%)] rtl:translate-x-1/2" />
      <div className="ember-wander absolute top-[10%] end-[-10%] aspect-square w-[60vw] max-w-[700px] rounded-full bg-[radial-gradient(circle,rgba(245,30,50,0.14)_0%,transparent_65%)]" />
    </div>
  );
}

/** A few sparks lifting off the coals. Hidden on phones and with reduced motion. */
export function Embers({ count = 14, className }: { count?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden max-sm:hidden motion-reduce:hidden", className)}>
      {Array.from({ length: count }, (_, index) => {
        // Deterministic spread so server and client markup match.
        const left = (index * 37) % 100;
        const delay = (index * 1.7) % 9;
        const duration = 7 + ((index * 13) % 6);
        const size = 2 + (index % 3);
        return (
          <span
            key={index}
            className="ember-spark bg-brand absolute bottom-0 rounded-full"
            style={{
              insetInlineStart: `${left}%`,
              width: size,
              height: size,
              animationDelay: `${delay}s`,
              animationDuration: `${duration}s`,
            }}
          />
        );
      })}
    </div>
  );
}
