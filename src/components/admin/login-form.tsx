"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";

const inputClass =
  "border-bone/12 bg-coal/60 text-bone focus:border-brand h-12 w-full rounded-xl border px-4 outline-none transition-colors";

/**
 * Posts to a stable API route, not a Server Action: a page left open across
 * a redeploy would otherwise submit a stale action id and fail with a
 * server error instead of signing in.
 */
export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsPending(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (response.ok && data?.ok) {
        router.push("/admin");
        router.refresh();
        return;
      }
      setError(data?.error ?? "ההתחברות נכשלה. נסו שוב.");
    } catch {
      setError("אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <div>
        <label htmlFor="email" className="text-bone mb-2 block text-sm font-bold">
          מייל
        </label>
        <input id="email" name="email" type="email" dir="ltr" autoComplete="username" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className="text-bone mb-2 block text-sm font-bold">
          סיסמה
        </label>
        <input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          required
          className={inputClass}
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="border-brand/50 bg-brand-dark/10 text-bone rounded-xl border px-4 py-3 text-[0.88rem] font-semibold"
        >
          {error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "מתחבר…" : "כניסה"}
      </Button>
    </form>
  );
}
