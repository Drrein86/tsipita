import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdmin } from "@/lib/auth";

export default async function AdminPanelLayout({
  children,
}: LayoutProps<"/admin">) {
  // Server-side gate for every screen below this layout.
  await requireAdmin();

  return <AdminShell>{children}</AdminShell>;
}
