"use client";

import { useState, useTransition } from "react";

import { setAcceptingOrdersAction, type ActionResult } from "@/app/actions/admin";
import { StatusMessage } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

/** One-click pause for a full kitchen or an early close. */
export function OrderingSwitch({ accepting, canEdit }: { accepting: boolean; canEdit: boolean }) {
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5",
        accepting ? "border-bone/12 bg-ink/60" : "border-brand/50 bg-brand/10",
      )}
    >
      <div>
        <p className="text-bone text-xl font-black">{accepting ? "האתר מקבל הזמנות" : "ההזמנות באתר מושהות"}</p>
        <p className="text-ash mt-1 text-[0.85rem]">
          {accepting ? "בתוך שעות הפעילות שהוגדרו." : "לקוחות רואים הודעת סגירה ולא יכולים להזמין."}
        </p>
      </div>
      {canEdit ? (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              if (accepting && !window.confirm("להשהות את קבלת ההזמנות באתר?")) return;
              setState(await setAcceptingOrdersAction(!accepting));
            })
          }
          className={cn(
            "rounded-full px-5 py-2.5 text-sm font-black transition-colors disabled:opacity-60",
            accepting ? "border-brand text-bone hover:bg-brand-dark border" : "bg-brand-dark text-bone hover:bg-brand-dark/85",
          )}
        >
          {pending ? "מעדכן…" : accepting ? "השהיית הזמנות" : "פתיחת הזמנות"}
        </button>
      ) : null}
      {state && !state.ok ? (
        <div className="w-full">
          <StatusMessage state={state} />
        </div>
      ) : null}
    </div>
  );
}
