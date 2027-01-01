import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/layout/logo";
import { getAdminUser } from "@/lib/auth";
import { adminSetupState } from "@/lib/auth/session-core";
import { getPrisma, isDatabaseConfigured } from "@/lib/prisma";

async function setupState(): Promise<"no-database" | "unreachable" | "ready" | "bootstrap" | "missing"> {
  if (!isDatabaseConfigured()) return "no-database";
  try {
    return await adminSetupState(getPrisma());
  } catch {
    return "unreachable";
  }
}

const NOTICE: Record<string, string> = {
  "no-database":
    "אזור הניהול לא זמין: מסד הנתונים לא הוגדר בשרת (DATABASE_URL). ההגדרה נעשית בהגדרות הפרויקט ב-Vercel.",
  unreachable: "לא ניתן להתחבר כרגע למסד הנתונים. ההזמנות לא אבדו — נסו שוב בעוד רגע.",
  missing:
    "עדיין לא נוצר משתמש ניהול. יש להגדיר בשרת ADMIN_EMAIL ו-ADMIN_PASSWORD (לפחות 10 תווים, אותיות וספרות) — ההתחברות הראשונה תיצור את חשבון הבעלים — או להריץ npm run admin:create.",
};

/** Shown after a stale login page post is bounced back here by the proxy. */
const LOGIN_ERROR: Record<string, string> = {
  invalid: "מייל או סיסמה שגויים",
  rate: "יותר מדי ניסיונות. נא לנסות שוב בעוד 15 דקות.",
  stale: "הדף התרענן לגרסה חדשה. הזינו את הפרטים שוב.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await getAdminUser()) redirect("/admin");
  const state = await setupState();
  const loginError = LOGIN_ERROR[(await searchParams).error ?? ""];

  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh items-center justify-center px-5 py-16 outline-none">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo withSlogan />
        </div>

        <div className="border-bone/12 bg-ink/70 rounded-[var(--radius-card)] border p-6 sm:p-8">
          <h1 className="text-bone text-3xl leading-none">כניסת מנהל</h1>
          <p className="text-ash mt-2 text-[0.9rem]">האזור הזה מיועד לצוות העסק בלבד.</p>

          {state === "ready" || state === "bootstrap" ? (
            <>
              {state === "bootstrap" ? (
                <p className="text-ash mt-4 text-[0.82rem]">
                  התחברות ראשונה: הזינו את פרטי הבעלים שהוגדרו בשרת. החשבון ייווצר בכניסה.
                </p>
              ) : null}
              {loginError ? (
                <p
                  role="alert"
                  className="border-brand/50 bg-brand-dark/10 text-bone mt-4 rounded-xl border px-4 py-3 text-[0.88rem] font-semibold"
                >
                  {loginError}
                </p>
              ) : null}
              <LoginForm />
            </>
          ) : (
            <p
              role="alert"
              className="border-brand/40 bg-brand-dark/10 text-bone mt-6 rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed"
            >
              {NOTICE[state]}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
