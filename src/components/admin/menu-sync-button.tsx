"use client";

import { useState, useTransition } from "react";

import { syncMenuFromExcelAction } from "@/app/actions/admin";

export function MenuSyncButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  return (
    <section className="border-brand/40 bg-brand/10 rounded-[var(--radius-card)] border p-5">
      <h2 className="text-bone text-2xl leading-none">עדכון תפריט מהאקסל</h2>
      <p className="text-ash mt-2 text-[0.92rem] leading-relaxed">
        מסנכרן את המסד החי לתפריט הבסיס שאושר: מחירים, שתייה בטעמים, סלטים ורטבים.
        שום דבר לא נמחק, היסטוריית הזמנות נשמרת.
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await syncMenuFromExcelAction();
            setMessage(result.ok ? (result.message ?? "התפריט סונכרן") : result.error);
          })
        }
        className="bg-brand text-bone mt-4 min-h-11 rounded-full px-6 font-black disabled:opacity-60"
      >
        {pending ? "מסנכרן…" : "סנכרן תפריט עכשיו"}
      </button>
      {message ? (
        <p role="status" className="text-bone mt-3 text-sm font-semibold">
          {message}
        </p>
      ) : null}
    </section>
  );
}
