import { UsersManager } from "@/components/admin/users-manager";
import { requireAdmin } from "@/lib/auth";
import { getPrisma } from "@/lib/prisma";

export default async function AdminUsersPage() {
  const user = await requireAdmin("users.manage");
  const users = await getPrisma().adminUser.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    select: { id: true, email: true, name: true, role: true, isActive: true, lastLoginAt: true },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-bone text-4xl leading-none">משתמשים</h1>
        <p className="text-ash mt-2">מי נכנס לניהול ומה מותר לו. אין הרשמה עצמית — רק בעלים מוסיף משתמשים.</p>
      </div>
      <UsersManager
        currentUserId={user.id}
        users={users.map((row) => ({ ...row, lastLoginAt: row.lastLoginAt?.toISOString() ?? null }))}
      />
    </div>
  );
}
