import { after } from "next/server";

import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { can, ROLE_LABELS } from "@/lib/auth/permissions";
import { log } from "@/lib/log";
import { processOutbox } from "@/lib/notifications/worker";
import { getPrisma } from "@/lib/prisma";

export default async function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  // Server-side gate for every screen below this layout. Actions check again.
  const user = await requireAdmin();

  // Staff open the panel all day: deliver any due notification retries meanwhile.
  after(async () => {
    try {
      await processOutbox(getPrisma(), { limit: 10 });
    } catch (error) {
      log.warn("outbox.panel_kick_failed", { error: error instanceof Error ? error : String(error) });
    }
  });

  return (
    <AdminShell
      user={{ name: user.name, email: user.email, roleLabel: ROLE_LABELS[user.role] }}
      permissions={{
        menu: can(user.role, "menu.edit"),
        settings: can(user.role, "settings.edit"),
        notifications: can(user.role, "notifications.manage"),
        users: can(user.role, "users.manage"),
        audit: can(user.role, "audit.view"),
      }}
    >
      {children}
    </AdminShell>
  );
}
