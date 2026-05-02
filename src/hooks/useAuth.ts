import { useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "manager" | "staff";

export interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  isAdmin: boolean;
  isManager: boolean;
  isStaff: boolean;
  /** Admin OR Manager — i.e. management-level access. */
  canManage: boolean;
  /** Can view sensitive financials (purchase price, profit, full expenses, diagnostics). */
  canViewFinancials: boolean;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [rolesLoading, setRolesLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setRolesLoading(true);
        setTimeout(() => fetchRoles(newSession.user.id), 0);
      } else {
        setRoles([]);
        setRolesLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        setRolesLoading(true);
        fetchRoles(s.user.id);
      } else {
        setRolesLoading(false);
      }
      setSessionLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function fetchRoles(userId: string) {
    try {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);
      setRoles((data?.map((r) => r.role as AppRole)) ?? []);
    } finally {
      setRolesLoading(false);
    }
  }

  const isAdmin = roles.includes("admin");
  const isManager = roles.includes("manager");
  const isStaff = roles.includes("staff");
  const canManage = isAdmin || isManager;
  const canViewFinancials = isAdmin || isManager;

  return {
    user,
    session,
    loading: sessionLoading || (!!user && rolesLoading),
    roles,
    isAdmin,
    isManager,
    isStaff,
    canManage,
    canViewFinancials,
  };
}
