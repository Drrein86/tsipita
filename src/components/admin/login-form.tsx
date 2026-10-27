"use client";

import { useActionState } from "react";

import { loginAction, type ActionResult } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

const inputClass =
  "border-bone/12 bg-coal/60 text-bone focus:border-brand h-12 w-full rounded-xl border px-4 outline-none transition-colors";

export function LoginForm() {
  const [state, formAction, isPending] = useActionState<ActionResult | null, FormData>(loginAction, null);

  return (
    <form action={formAction} className="mt-6 space-y-4">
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

      {state && !state.ok ? (
        <p
          role="alert"
          className="border-brand/50 bg-brand/10 text-bone rounded-xl border px-4 py-3 text-[0.88rem] font-semibold"
        >
          {state.error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "מתחבר…" : "כניסה"}
      </Button>
    </form>
  );
}
