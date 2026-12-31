"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" tabIndex={-1} className="bg-grain flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center outline-none">
      <Logo withSlogan />
      <div>
        <h1 className="text-bone text-3xl">משהו נשרף בדרך</h1>
        <p className="text-ash mt-2 max-w-md">
          נתקלנו בשגיאה בטעינת הדף. אפשר לנסות שוב, או לחזור לתפריט.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="button" size="lg" onClick={reset}>
          לנסות שוב
        </Button>
        <ButtonLink href="/menu" variant="outline" size="lg">
          לתפריט
        </ButtonLink>
      </div>
    </main>
  );
}
