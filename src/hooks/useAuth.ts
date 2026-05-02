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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user) {
        setTimeout(() => fetchRoles(newSession.user.id), 0);
      } else {
        setRoles([]);
      }
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) fetchRoles(s.user.id);
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function fetchRoles(userId: string) {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    let next = (data?.map((r) => r.role as AppRole)) ?? [];
    // Temporary single-admin mode: every signed-in user is treated as admin.
    if (!next.includes("admin")) {
      next = ["admin", ...next];
      // Best-effort backfill so server-side RLS also sees the admin role.
      supabase.from("user_roles").insert({ user_id: userId, role: "admin" }).then(() => {});
    }
    setRoles(next);
  }

  // Temporary single-admin mode: any authenticated user has full admin access.
  const effectiveRoles: AppRole[] = user ? (roles.length ? roles : ["admin"]) : [];
  const isAdmin = !!user;
  const isManager = !!user;
  const isStaff = !!user;

  return {
    user,
    session,
    loading,
    roles: effectiveRoles,
    isAdmin,
    isManager,
    isStaff,
    canManage: !!user,
    canViewFinancials: !!user,
  };
}
