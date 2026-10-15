import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { Logo } from "@/components/layout/logo";
import { isAdminAuthenticated, isAdminConfigured } from "@/lib/auth";

export default async function AdminLoginPage() {
  if (await isAdminAuthenticated()) {
    redirect("/admin");
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo withSlogan />
        </div>

        <div className="border-bone/12 bg-ink/70 rounded-[var(--radius-card)] border p-6 sm:p-8">
          <h1 className="text-bone text-3xl leading-none">כניסת מנהל</h1>
          <p className="text-ash mt-2 text-[0.9rem]">
            האזור הזה מיועד לבעל העסק בלבד.
          </p>

          {isAdminConfigured() ? (
            <LoginForm />
          ) : (
            <p
              role="alert"
              className="border-brand/40 bg-brand/10 text-bone mt-6 rounded-xl border px-4 py-3 text-[0.88rem] leading-relaxed"
            >
              אזור הניהול מושבת. יש להגדיר את משתני הסביבה{" "}
              <code className="num">ADMIN_PASSWORD</code> ו-
              <code className="num">ADMIN_SESSION_SECRET</code> ולהפעיל מחדש את
              השרת.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
