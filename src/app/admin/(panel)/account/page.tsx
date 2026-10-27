import { AccountForm } from "@/components/admin/account-form";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/auth/permissions";

export default async function AdminAccountPage() {
  const user = await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">החשבון שלי</h1>
        <p className="text-ash mt-2">
          {user.name} · <span dir="ltr">{user.email}</span> · {ROLE_LABELS[user.role]}
        </p>
      </div>
      <AccountForm />
    </div>
  );
}
