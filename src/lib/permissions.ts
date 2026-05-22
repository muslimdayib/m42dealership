/**
 * Code-defined permission system for M42 Motors.
 *
 * Roles live in the DB (`user_roles` table, `app_role` enum).
 * Permissions are derived from the role at runtime — no extra DB tables needed.
 */

// ─── Roles ────────────────────────────────────────────────────────────
export type AppRole = "admin" | "manager" | "staff" | "accountant" | "viewer";

export const ALL_ROLES: { value: AppRole; label: string }[] = [
  { value: "admin", label: "Admin (Owner)" },
  { value: "manager", label: "Manager" },
  { value: "staff", label: "Salesperson" },
  { value: "accountant", label: "Accountant" },
  { value: "viewer", label: "Viewer" },
];

// ─── Permissions ──────────────────────────────────────────────────────
export type Permission =
  | "manage_users"
  | "view_inventory"
  | "edit_inventory"
  | "manage_sales"
  | "view_reports"
  | "manage_finance"
  | "manage_settings"
  | "manage_hr"
  | "manage_repairs"
  | "manage_marketing"
  | "manage_tasks"
  | "manage_appointments";

/** What each role is allowed to do */
export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  admin: [
    "manage_users",
    "view_inventory",
    "edit_inventory",
    "manage_sales",
    "view_reports",
    "manage_finance",
    "manage_settings",
    "manage_hr",
    "manage_repairs",
    "manage_marketing",
    "manage_tasks",
    "manage_appointments",
  ],
  manager: [
    "view_inventory",
    "edit_inventory",
    "manage_sales",
    "view_reports",
    "manage_finance",
    "manage_settings",
    "manage_hr",
    "manage_repairs",
    "manage_marketing",
    "manage_tasks",
    "manage_appointments",
  ],
  staff: [
    "view_inventory",
    "manage_sales",
    "manage_tasks",
    "manage_appointments",
  ],
  accountant: [
    "view_inventory",
    "view_reports",
    "manage_finance",
  ],
  viewer: [
    "view_inventory",
    "view_reports",
  ],
};

/** Check if a set of roles grants a specific permission */
export function rolesHavePermission(roles: AppRole[], permission: Permission): boolean {
  return roles.some((role) => ROLE_PERMISSIONS[role]?.includes(permission));
}

/** Get the union of all permissions for a set of roles */
export function getPermissionsForRoles(roles: AppRole[]): Permission[] {
  const perms = new Set<Permission>();
  for (const role of roles) {
    for (const p of ROLE_PERMISSIONS[role] ?? []) {
      perms.add(p);
    }
  }
  return Array.from(perms);
}

/** Human-readable permission labels */
export const PERMISSION_LABELS: Record<Permission, string> = {
  manage_users: "Manage Users",
  view_inventory: "View Inventory",
  edit_inventory: "Edit Inventory",
  manage_sales: "Manage Sales",
  view_reports: "View Reports",
  manage_finance: "Manage Finance",
  manage_settings: "Manage Settings",
  manage_hr: "Manage HR & Staff",
  manage_repairs: "Manage Repairs",
  manage_marketing: "Manage Marketing",
  manage_tasks: "Manage Tasks",
  manage_appointments: "Manage Appointments",
};
