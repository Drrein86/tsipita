"use client";

import { useState, useTransition } from "react";

import { changeOwnPasswordAction, type ActionResult } from "@/app/actions/admin";
import { AdminField, Card, StatusMessage } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";

export function AccountForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  return (
    <Card title="שינוי סיסמה" description="השינוי מנתק את ההתחברויות שלך במכשירים אחרים.">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          startTransition(async () => {
            const result = await changeOwnPasswordAction({ current, next });
            setState(result);
            if (result.ok) {
              setCurrent("");
              setNext("");
            }
          });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField
            id="current-password"
            label="סיסמה נוכחית"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            error={errors.current}
          />
          <AdminField
            id="new-password"
            label="סיסמה חדשה"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            error={errors.next}
            hint="לפחות 10 תווים, אותיות וספרות."
          />
        </div>
        <StatusMessage state={state} />
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "שומר…" : "עדכון סיסמה"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
