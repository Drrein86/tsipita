"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { logoutAction } from "@/app/actions/admin";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "סקירה" },
  { href: "/admin/orders", label: "הזמנות" },
  { href: "/admin/menu", label: "תפריט" },
  { href: "/admin/addons", label: "אפשרויות" },
  { href: "/admin/meals", label: "ארוחות" },
  { href: "/admin/promotions", label: "מבצעים" },
  { href: "/admin/reviews", label: "ביקורות" },
  { href: "/admin/settings", label: "הגדרות" },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen">
      <header className="border-bone/10 bg-ink/80 sticky top-0 z-40 border-b backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/admin" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="text-ash hover:text-bone hidden text-sm font-semibold transition-colors sm:block"
            >
              לאתר
            </Link>
            <form action={logoutAction}>
              <button
                type="submit"
                className="border-bone/20 text-ash hover:border-brand hover:text-bone rounded-full border px-4 py-2 text-sm font-bold transition-colors"
              >
                התנתקות
              </button>
            </form>
          </div>
        </div>

        <nav
          aria-label="ניווט ניהול"
          className="border-bone/10 scrollbar-none overflow-x-auto border-t"
        >
          <ul className="mx-auto flex max-w-6xl gap-1 px-4 py-2 sm:px-6">
            {LINKS.map((link) => {
              const active =
                link.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={cn(
                      "block shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors",
                      active
                        ? "bg-brand text-bone"
                        : "text-ash hover:bg-bone/5 hover:text-bone",
                    )}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
