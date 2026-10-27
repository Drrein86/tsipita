import type { AdminRole } from "@prisma/client";

/**
 * Who may do what in the admin. STAFF run the kitchen screen; MANAGER also
 * edits the menu and settings; OWNER additionally manages users and sees the
 * audit trail.
 */
export type Permission =
  | "orders.view"
  | "orders.update"
  | "orders.refund"
  | "menu.edit"
  | "settings.edit"
  | "notifications.manage"
  | "users.manage"
  | "audit.view";

const GRANTS: Record<AdminRole, Permission[]> = {
  STAFF: ["orders.view", "orders.update"],
  MANAGER: ["orders.view", "orders.update", "orders.refund", "menu.edit", "settings.edit", "notifications.manage"],
  OWNER: [
    "orders.view",
    "orders.update",
    "orders.refund",
    "menu.edit",
    "settings.edit",
    "notifications.manage",
    "users.manage",
    "audit.view",
  ],
};

export function can(role: AdminRole, permission: Permission): boolean {
  return GRANTS[role].includes(permission);
}

export const ROLE_LABELS: Record<AdminRole, string> = {
  OWNER: "בעלים",
  MANAGER: "מנהל",
  STAFF: "צוות",
};
