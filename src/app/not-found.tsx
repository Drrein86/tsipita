import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

export const metadata: Metadata = {
  title: { absolute: "הדף לא נמצא | ציפיתה" },
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="bg-grain flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center outline-none">
      <Logo withSlogan />
      <p className="text-brand-text font-display text-7xl leading-none">404</p>
      <div>
        <h1 className="text-bone text-3xl">הדף הזה לא קיים</h1>
        <p className="text-ash mt-2">אבל התפריט כן, והוא שווה את הקליק.</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href="/menu" size="lg">
          לתפריט שלנו
        </ButtonLink>
        <ButtonLink href="/" variant="outline" size="lg">
          לדף הבית
        </ButtonLink>
      </div>
    </main>
  );
}
