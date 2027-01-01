"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  deleteReviewAction,
  saveReviewAction,
  type ActionResult,
} from "@/app/actions/admin";
import {
  AdminField,
  AdminSelect,
  AdminTextarea,
  Card,
  StatusMessage,
  Toggle,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { PlusIcon, TrashIcon } from "@/components/ui/icons";
import type { Review } from "@/lib/types";

export function ReviewsManager({ reviews }: { reviews: Review[] }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Review | null>(null);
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
      <p className="border-smoke-gold/40 bg-smoke-gold/8 text-ash rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed">
        יש להזין ביקורות אמיתיות בלבד, ובהסכמת הלקוח. אזור הביקורות באתר מוסתר
        כל עוד אין ביקורות מפורסמות.
      </p>

      <StatusMessage state={state} />

      {draft ? (
        <Card title={draft.id ? "עריכת ביקורת" : "ביקורת חדשה"}>
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <AdminField
                id="review-author"
                label="שם הממליץ/ה"
                value={draft.author}
                onChange={(event) =>
                  setDraft({ ...draft, author: event.target.value })
                }
                error={
                  state && !state.ok ? state.fieldErrors?.author : undefined
                }
              />
              <AdminField
                id="review-source"
                label="מקור"
                value={draft.source ?? ""}
                onChange={(event) =>
                  setDraft({ ...draft, source: event.target.value })
                }
                placeholder="Google / Instagram"
              />
              <AdminSelect
                id="review-rating"
                label="דירוג"
                value={draft.rating === null ? "" : String(draft.rating)}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    rating:
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                  })
                }
              >
                <option value="">ללא דירוג</option>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </AdminSelect>
            </div>

            <AdminTextarea
              id="review-body"
              label="תוכן הביקורת"
              rows={4}
              maxLength={500}
              value={draft.body}
              onChange={(value) => setDraft({ ...draft, body: value })}
            />

            <Toggle
              label="מפורסמת באתר"
              checked={draft.isPublished}
              onChange={(checked) =>
                setDraft({ ...draft, isPublished: checked })
              }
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
                      saveReviewAction({
                        ...draft,
                        id: draft.id || undefined,
                        source: draft.source ?? "",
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
          title="ביקורות"
          actions={
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setState(null);
                setDraft({
                  id: "",
                  author: "",
                  body: "",
                  rating: 5,
                  source: "",
                  isPublished: false,
                });
              }}
            >
              <PlusIcon className="h-4 w-4" />
              ביקורת חדשה
            </Button>
          }
        >
          {reviews.length === 0 ? (
            <p className="text-ash">לא הוזנו ביקורות.</p>
          ) : (
            <ul className="space-y-2">
              {reviews.map((review) => (
                <li
                  key={review.id}
                  className="border-bone/10 bg-coal/50 rounded-2xl border p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-bone font-bold">
                      {review.author}
                      {review.source ? (
                        <span className="text-ash font-normal">
                          {" "}
                          · {review.source}
                        </span>
                      ) : null}
                      {review.rating ? (
                        <span className="text-brand-text num"> · {review.rating}/5</span>
                      ) : null}
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          review.isPublished
                            ? "border-smoke-gold/50 text-smoke-gold rounded-full border px-3 py-1 text-[0.76rem] font-bold"
                            : "border-bone/20 text-ash rounded-full border px-3 py-1 text-[0.76rem] font-bold"
                        }
                      >
                        {review.isPublished ? "מפורסמת" : "מוסתרת"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setState(null);
                          setDraft(review);
                        }}
                        className="border-bone/20 text-bone hover:border-brand rounded-full border px-3 py-1.5 text-[0.78rem] font-bold transition-colors"
                      >
                        עריכה
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (window.confirm("למחוק את הביקורת?")) {
                            run(() => deleteReviewAction(review.id));
                          }
                        }}
                        aria-label="מחיקת ביקורת"
                        className="text-ash hover:text-brand-text flex h-9 w-9 items-center justify-center rounded-full transition-colors"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="text-ash mt-2 text-[0.9rem] leading-relaxed">
                    {review.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
