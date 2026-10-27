"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveAdminUserAction, type ActionResult } from "@/app/actions/admin";
import { AdminField, AdminSelect, Card, StatusMessage, Toggle } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";

type Role = "OWNER" | "MANAGER" | "STAFF";
export type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
};

const ROLE_TEXT: Record<Role, string> = {
  OWNER: "בעלים — הכול, כולל משתמשים ויומן",
  MANAGER: "מנהל — הזמנות, תפריט, הגדרות, החזרים",
  STAFF: "צוות — צפייה ועדכון הזמנות",
};

type Draft = { id?: string; email: string; name: string; role: Role; isActive: boolean; password: string };
const EMPTY: Draft = { email: "", name: "", role: "STAFF", isActive: true, password: "" };

export function UsersManager({ users, currentUserId }: { users: AdminUserRow[]; currentUserId: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  function save() {
    if (!draft) return;
    startTransition(async () => {
      const result = await saveAdminUserAction(draft);
      setState(result);
      if (result.ok) {
        setDraft(null);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      <StatusMessage state={state} />

      <Card
        title="משתמשי ניהול"
        actions={
          <Button type="button" onClick={() => setDraft({ ...EMPTY })}>
            משתמש חדש
          </Button>
        }
      >
        <ul className="divide-bone/10 divide-y">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-bone font-bold">
                  {user.name} {user.id === currentUserId ? <span className="text-ash text-sm">(את/ה)</span> : null}
                </p>
                <p className="text-ash text-[0.82rem]" dir="ltr">
                  {user.email}
                </p>
                <p className="text-ash text-[0.8rem]">
                  {ROLE_TEXT[user.role]} · {user.isActive ? "פעיל" : "מושבת"}
                  {user.lastLoginAt ? (
                    <>
                      {" · כניסה אחרונה "}
                      <span className="num">{new Date(user.lastLoginAt).toLocaleString("he-IL", { timeZone: "Asia/Jerusalem" })}</span>
                    </>
                  ) : null}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setDraft({ id: user.id, email: user.email, name: user.name, role: user.role, isActive: user.isActive, password: "" })
                }
              >
                עריכה
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      {draft ? (
        <Card title={draft.id ? "עריכת משתמש" : "משתמש חדש"}>
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField id="user-name" label="שם" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} error={errors.name} />
            <AdminField
              id="user-email"
              label="מייל"
              type="email"
              dir="ltr"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              error={errors.email}
            />
            <AdminSelect id="user-role" label="הרשאה" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}>
              {(Object.keys(ROLE_TEXT) as Role[]).map((role) => (
                <option key={role} value={role}>
                  {ROLE_TEXT[role]}
                </option>
              ))}
            </AdminSelect>
            <AdminField
              id="user-password"
              label={draft.id ? "סיסמה חדשה (ריק = ללא שינוי)" : "סיסמה"}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={draft.password}
              onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              error={errors.password}
              hint="לפחות 10 תווים, אותיות וספרות. שינוי מנתק את ההתחברויות הקיימות."
            />
          </div>
          <div className="mt-4">
            <Toggle
              label="משתמש פעיל"
              description="השבתה מנתקת מיד את כל ההתחברויות של המשתמש."
              checked={draft.isActive}
              onChange={(isActive) => setDraft({ ...draft, isActive })}
            />
          </div>
          <div className="mt-5 flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setDraft(null)}>
              ביטול
            </Button>
            <Button type="button" disabled={pending} onClick={save}>
              {pending ? "שומר…" : "שמירה"}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
