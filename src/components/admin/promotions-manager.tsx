"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  deletePromotionAction,
  savePromotionAction,
  type ActionResult,
} from "@/app/actions/admin";
import {
  AdminField,
  AdminTextarea,
  Card,
  StatusMessage,
  Toggle,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import type { Promotion } from "@/lib/types";

export function PromotionsManager({
  promotions,
}: {
  promotions: Promotion[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Promotion | null>(null);
  const [state, setState] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action();
      setState(result);
      if (result.ok) {
        onSuccess?.();
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <StatusMessage state={state} />

      {draft ? (
        <Card title={draft.id ? "עריכת מבצע" : "מבצע חדש"}>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
              <AdminField
                id="promo-title"
                label="כותרת"
                value={draft.title}
                onChange={(event) =>
                  setDraft({ ...draft, title: event.target.value })
                }
                error={state && !state.ok ? state.fieldErrors?.title : undefined}
              />
              <AdminField
                id="promo-percent"
                label="הנחה (%)"
                type="number"
                min={1}
                max={100}
                value={draft.percentOff}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    percentOff: Number(event.target.value) || 0,
                  })
                }
              />
            </div>

            <AdminTextarea
              id="promo-description"
              label="תיאור קצר"
              rows={2}
              maxLength={160}
              value={draft.description}
              onChange={(value) => setDraft({ ...draft, description: value })}
            />

            <Toggle
              label="המבצע פעיל"
              description="מבצע פעיל אחד מוחל על סכום הביניים בסל ובהזמנה."
              checked={draft.isActive}
              onChange={(checked) => setDraft({ ...draft, isActive: checked })}
            />

            <div className="border-bone/12 flex justify-end gap-2 border-t pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setDraft(null);
                  setState(null);
                }}
              >
                ביטול
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={() =>
                  run(
                    () =>
                      savePromotionAction({
                        ...draft,
                        id: draft.id || undefined,
                        percentOff: Number(draft.percentOff) || 0,
                      }),
                    () => setDraft(null),
                  )
                }
              >
                {isPending ? "שומר…" : "שמירה"}
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Card
          title="מבצעים"
          description="ההנחה מחושבת בשרת על סכום הביניים. רק מבצע פעיל אחד מוחל בכל פעם."
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft({
                  id: "",
                  title: "",
                  description: "",
                  percentOff: 10,
                  isActive: false,
                });
              }}
            >
              <PlusIcon className="h-4 w-4" />
              מבצע חדש
            </Button>
          }
        >
          {promotions.length === 0 ? (
            <p className="text-ash">לא הוגדרו מבצעים.</p>
          ) : (
            <ul className="space-y-2">
              {promotions.map((promotion) => (
                <li
                  key={promotion.id}
                  className="border-bone/10 bg-coal/50 flex flex-wrap items-center gap-3 rounded-2xl border p-4"
                >
                  <span className="bg-brand-dark text-bone num rounded-full px-2.5 py-1 text-[0.8rem] font-black">
                    {promotion.percentOff}%
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-bone font-bold">{promotion.title}</p>
                    {promotion.description ? (
                      <p className="text-ash text-[0.82rem]">
                        {promotion.description}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={
                      promotion.isActive
                        ? "border-smoke-gold/50 text-smoke-gold rounded-full border px-3 py-1 text-[0.76rem] font-bold"
                        : "border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.76rem] font-bold"
                    }
                  >
                    {promotion.isActive ? "פעיל" : "כבוי"}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setState(null);
                        setDraft(promotion);
                      }}
                      className="border-bone/20 text-bone hover:border-brand rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition-colors"
                    >
                      עריכה
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (window.confirm(`למחוק את "${promotion.title}"?`)) {
                          run(() => deletePromotionAction(promotion.id));
                        }
                      }}
                      aria-label={`מחיקת ${promotion.title}`}
                      className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full transition-colors"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
