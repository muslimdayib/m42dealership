import { useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import {
  type AppRole,
  type Permission,
  getPermissionsForRoles,
  rolesHavePermission,
} from "@/lib/permissions";

// Re-export so existing imports still work
export type { AppRole } from "@/lib/permissions";

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  permissions: Permission[];
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  /** Admin OR Manager — i.e. management-level access. */
  canManage: boolean;
  /** Can view sensitive financials (purchase price, profit, full expenses, diagnostics). */
  canViewFinancials: boolean;
  /** Check if user has a specific permission */
  hasPermission: (p: Permission) => boolean;
  /** Profile data */
  profile: { full_name: string | null; email: string | null; is_active: boolean } | null;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [profile, setProfile] = useState<AuthState["profile"]>(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      console.log("[useAuth] onAuthStateChange:", _event, newSession?.user?.id);
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setRolesLoading(true);
        // Use setTimeout to avoid potential Supabase deadlock during initial auth
        setTimeout(() => fetchUserData(newSession.user.id), 0);
      } else {
        setRoles([]);
        setProfile(null);
        setRolesLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      console.log("[useAuth] getSession:", s?.user?.id ?? "no session");
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setRolesLoading(true);
        fetchUserData(s.user.id);
      } else {
        setRolesLoading(false);
      }
      setSessionLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function fetchUserData(userId: string) {
    try {
      // Fetch roles
      const { data: roleRows, error: roleErr } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);

      if (roleErr) {
        console.error("[useAuth] Failed to fetch roles:", roleErr.message);
      }

      const fetchedRoles = (roleRows?.map((r) => r.role as AppRole)) ?? [];
      console.log("[useAuth] Roles for user", userId, ":", fetchedRoles);
      setRoles(fetchedRoles);

      // Fetch profile
      const { data: profileData, error: profileErr } = await supabase
        .from("profiles")
        .select("full_name, email, is_active")
        .eq("id", userId)
        .maybeSingle();

      if (profileErr) {
        console.error("[useAuth] Failed to fetch profile:", profileErr.message);
      }

      if (profileData) {
        setProfile({
          full_name: profileData.full_name,
          email: profileData.email,
          // is_active may not exist yet if migration hasn't run
          is_active: (profileData as any).is_active ?? true,
        });
      }
    } catch (err) {
      console.error("[useAuth] Unexpected error fetching user data:", err);
    } finally {
      setRolesLoading(false);
    }
  }

  const isAdmin = roles.includes("admin");
  const isManager = roles.includes("manager");
  const isStaff = roles.includes("staff");
  const canManage = isAdmin || isManager;
  const canViewFinancials = isAdmin || isManager;

  const permissions = getPermissionsForRoles(roles);
  const hasPermission = (p: Permission) => rolesHavePermission(roles, p);

  return {
    user,
    session,
    loading: sessionLoading || (!!user && rolesLoading),
    roles,
    permissions,
    isAdmin,
    isManager,
    isStaff,
    canManage,
    canViewFinancials,
    hasPermission,
    profile,
  };
}
