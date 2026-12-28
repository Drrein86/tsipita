import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "outline" | "ghost" | "gold";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-bold tracking-tight " +
  "transition-[transform,background-color,border-color,box-shadow,color] duration-200 " +
  "ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] disabled:pointer-events-none " +
  "disabled:opacity-45 select-none";

const variants: Record<Variant, string> = {
  primary:
    "relative isolate overflow-hidden text-bone " +
    "bg-[linear-gradient(135deg,#c40f22_0%,#a80e1e_52%,#7d0a16_100%)] " +
    "shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_16px_36px_-14px_rgba(245,30,50,0.8)] " +
    "hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_22px_44px_-14px_rgba(245,30,50,0.9)] " +
    // Light sweep across the button on hover, like flame catching the edge
    "before:absolute before:inset-0 before:-z-10 before:-translate-x-full before:bg-[linear-gradient(110deg,transparent_30%,rgba(255,236,220,0.22)_50%,transparent_70%)] " +
    "before:transition-transform before:duration-700 hover:before:translate-x-full motion-reduce:before:hidden motion-reduce:hover:translate-y-0",
  outline:
    "border border-bone/20 bg-bone/[0.04] text-bone backdrop-blur hover:border-gold/60 hover:bg-bone/[0.08]",
  ghost: "text-ash hover:text-bone hover:bg-bone/5",
  gold: "border border-gold/50 text-gold hover:bg-gold/10",
};

const sizes: Record<Size, string> = {
  sm: "h-11 px-5 text-[0.95rem]",
  md: "h-12 px-6 text-base",
  lg: "h-14 px-8 text-base sm:text-lg",
};

type SharedProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: SharedProps & ComponentProps<"button">) {
  return (
    <button
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: SharedProps & ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {children}
    </Link>
  );
}

/** External destination (Click-to-Chat). Not a Next.js route. */
export function ButtonAnchor({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: SharedProps & ComponentProps<"a">) {
  return (
    <a className={cn(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </a>
  );
}
