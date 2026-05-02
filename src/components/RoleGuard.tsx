import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth, AppRole } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";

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
  if (!roles.some((r) => allow.includes(r))) return <Navigate to="/" replace />;
  return <>{children}</>;
}
