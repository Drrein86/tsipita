"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { deleteSpecialHourAction, saveSpecialHourAction, type ActionResult } from "@/app/actions/admin";
import { AdminField, Card, StatusMessage, Toggle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { TrashIcon } from "@/components/ui/icons";
import type { SpecialHour } from "@/lib/types";

type Draft = { date: string; label: string; isClosed: boolean; opens: string; closes: string };
const EMPTY: Draft = { date: "", label: "", isClosed: true, opens: "", closes: "" };

function formatDate(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("he-IL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

/** Holidays, events and one-off closures. They override the weekly hours for that date. */
export function SpecialHoursManager({ items }: { items: SpecialHour[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <Card title="שעות מיוחדות וחגים" description="תאריך שמוגדר כאן גובר על השעות השבועיות. האתר לא יקבל הזמנות כשסגור.">
      {items.length > 0 ? (
        <ul className="divide-bone/10 mb-5 divide-y">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-bone text-[0.92rem]">
                <span className="font-bold">{formatDate(item.date)}</span>
                {item.label ? ` · ${item.label}` : ""} ·{" "}
                {item.isClosed ? "סגור" : <span className="num">{`${item.opens}–${item.closes}`}</span>}
              </span>
              <button
                type="button"
                aria-label={`מחיקת ${formatDate(item.date)}`}
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const result = await deleteSpecialHourAction(item.id);
                    setState(result);
                    if (result.ok) router.refresh();
                  })
                }
                className="text-ash hover:text-brand-text flex h-10 w-10 items-center justify-center rounded-full"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ash mb-5 text-[0.88rem]">לא הוגדרו תאריכים מיוחדים.</p>
      )}

      <div className="grid items-end gap-3 sm:grid-cols-[10rem_1fr]">
        <AdminField
          id="special-date"
          label="תאריך"
          type="date"
          value={draft.date}
          onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          error={errors.date}
        />
        <AdminField
          id="special-label"
          label="תיאור (למשל: ערב יום כיפור)"
          value={draft.label}
          maxLength={60}
          onChange={(e) => setDraft({ ...draft, label: e.target.value })}
        />
      </div>
      <div className="mt-3">
        <Toggle label="סגור כל היום" checked={draft.isClosed} onChange={(isClosed) => setDraft({ ...draft, isClosed })} />
      </div>
      {!draft.isClosed ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <AdminField
            id="special-opens"
            label="פתיחה"
            type="time"
            value={draft.opens}
            onChange={(e) => setDraft({ ...draft, opens: e.target.value })}
            error={errors.opens}
          />
          <AdminField
            id="special-closes"
            label="סגירה"
            type="time"
            value={draft.closes}
            onChange={(e) => setDraft({ ...draft, closes: e.target.value })}
          />
        </div>
      ) : null}
      <div className="mt-4 flex items-center justify-between gap-3">
        <StatusMessage state={state} />
        <Button
          type="button"
          disabled={pending || !draft.date}
          onClick={() =>
            startTransition(async () => {
              const result = await saveSpecialHourAction({
                date: draft.date,
                label: draft.label,
                isClosed: draft.isClosed,
                opens: draft.isClosed || !draft.opens ? null : draft.opens,
                closes: draft.isClosed || !draft.closes ? null : draft.closes,
              });
              setState(result);
              if (result.ok) {
                setDraft(EMPTY);
                router.refresh();
              }
            })
          }
        >
          הוספת תאריך
        </Button>
      </div>
    </Card>
  );
}
