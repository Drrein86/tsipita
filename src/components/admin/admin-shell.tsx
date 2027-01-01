"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { logoutAction } from "@/app/actions/admin";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";

type Permissions = {
  menu: boolean;
  settings: boolean;
  notifications: boolean;
  users: boolean;
  audit: boolean;
};

const LINKS: { href: string; label: string; needs?: keyof Permissions }[] = [
  { href: "/admin", label: "סקירה" },
  { href: "/admin/orders", label: "הזמנות" },
  { href: "/admin/menu", label: "מנות ושתייה", needs: "menu" },
  { href: "/admin/addons", label: "סלטים ורטבים", needs: "menu" },
  { href: "/admin/meals", label: "ארוחות ומבצעים", needs: "menu" },
  { href: "/admin/promotions", label: "מבצעים", needs: "menu" },
  { href: "/admin/reviews", label: "ביקורות", needs: "menu" },
  { href: "/admin/growth", label: "קידום אורגני" },
  { href: "/admin/settings", label: "הגדרות", needs: "settings" },
  { href: "/admin/notifications", label: "התראות", needs: "notifications" },
  { href: "/admin/users", label: "משתמשים", needs: "users" },
  { href: "/admin/audit", label: "יומן פעולות", needs: "audit" },
];

export function AdminShell({
  children,
  user,
  permissions,
}: {
  children: ReactNode;
  user: { name: string; email: string; roleLabel: string };
  permissions: Permissions;
}) {
  const pathname = usePathname();
  const links = LINKS.filter((link) => !link.needs || permissions[link.needs]);

  return (
    <div className="min-h-dvh">
      <header className="border-bone/10 bg-ink/80 sticky top-0 z-40 border-b backdrop-blur-xl print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/admin" className="shrink-0">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/admin/account"
              className="text-ash hover:text-bone hidden text-right text-[0.8rem] leading-tight sm:block"
            >
              <span className="text-bone block font-bold">{user.name}</span>
              <span>{user.roleLabel}</span>
            </Link>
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

        <nav aria-label="ניווט ניהול" className="border-bone/10 scrollbar-none overflow-x-auto border-t">
          <ul className="mx-auto flex max-w-6xl gap-1 px-4 py-2 sm:px-6">
            {links.map((link) => {
              const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "block shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors",
                      active ? "bg-brand-dark text-bone" : "text-ash hover:bg-bone/5 hover:text-bone",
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

      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 outline-none sm:px-6 print:max-w-none print:p-0">{children}</main>
    </div>
  );
}
