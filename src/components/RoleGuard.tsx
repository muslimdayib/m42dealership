import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth, AppRole } from "@/hooks/useAuth";
import { Loader2, ShieldX } from "lucide-react";
import type { Permission } from "@/lib/permissions";

/**
 * Wrap a route to require one of the given roles. Redirects to "/" if the
 * authenticated user lacks any of them.
 */
export function RoleGuard({ allow, children }: { allow: AppRole[]; children: ReactNode }) {
  const { user, roles, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!roles.some((r) => allow.includes(r))) {
    console.warn("[RoleGuard] Access denied. User roles:", roles, "Required:", allow);
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <ShieldX className="w-16 h-16 text-destructive opacity-60" />
        <h2 className="text-xl font-semibold text-foreground">Access Denied</h2>
        <p className="text-muted-foreground text-sm">You don't have permission to view this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}

/**
 * Wrap a route to require a specific permission. Shows access denied
 * if the authenticated user lacks the permission.
 */
export function PermissionGuard({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { user, loading, hasPermission } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (!hasPermission(permission)) {
    console.warn("[PermissionGuard] Access denied. Required permission:", permission);
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <ShieldX className="w-16 h-16 text-destructive opacity-60" />
        <h2 className="text-xl font-semibold text-foreground">Access Denied</h2>
        <p className="text-muted-foreground text-sm">You don't have the required permission: <strong>{permission}</strong></p>
      </div>
    );
  }
  return <>{children}</>;
}
