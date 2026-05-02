import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Trash2, UserPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const userSchema = z.object({
  full_name: z.string().trim().min(1, "Name required").max(100),
  email: z.string().trim().email("Invalid email").max(255),
  password: z.string().min(8, "Min 8 characters").max(72),
  role: z.enum(["admin", "manager", "staff"]),
  branch_id: z.string().uuid().nullable(),
});

interface UserRow {
  id: string;
  full_name: string | null;
  email: string | null;
  branch_id: string | null;
  branches?: { name: string } | null;
  role: "admin" | "manager" | "staff" | null;
}

const roleColor: Record<string, "default" | "secondary" | "destructive"> = {
  admin: "destructive",
  manager: "default",
  staff: "secondary",
};

export default function Users() {
  const { branches } = useBranch();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "staff" as "admin"|"manager"|"staff", branch_id: "" });

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const [{ data: profiles }, { data: roles }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, branch_id, branches(name)"),
      supabase.from("user_roles").select("user_id, role"),
    ]);
    const roleMap = new Map((roles ?? []).map((r: any) => [r.user_id, r.role]));
    setUsers(((profiles ?? []) as any[]).map((p) => ({ ...p, role: roleMap.get(p.id) ?? null })));
    setLoading(false);
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    const parsed = userSchema.safeParse({
      full_name: form.full_name,
      email: form.email,
      password: form.password,
      role: form.role,
      branch_id: form.branch_id || null,
    });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase.functions.invoke("admin-create-user", {
      body: parsed.data,
    });
    setSubmitting(false);
    if (error || (data as any)?.error) {
      toast.error((data as any)?.error ?? error?.message ?? "Failed to create user");
      return;
    }
    toast.success("User created");
    setOpen(false);
    setForm({ full_name: "", email: "", password: "", role: "staff", branch_id: "" });
    load();
  }

  async function updateRole(userId: string, role: "admin"|"manager"|"staff") {
    const { error: delErr } = await supabase.from("user_roles").delete().eq("user_id", userId);
    if (delErr) return toast.error(delErr.message);
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) return toast.error(error.message);
    toast.success("Role updated");
    load();
  }

  async function updateBranch(userId: string, branch_id: string) {
    const { error } = await supabase.from("profiles").update({ branch_id: branch_id || null }).eq("id", userId);
    if (error) return toast.error(error.message);
    toast.success("Branch updated");
    load();
  }

  async function removeUser(userId: string) {
    if (!confirm("Remove this user's role and branch access? They will lose all access until reassigned.")) return;
    await supabase.from("user_roles").delete().eq("user_id", userId);
    await supabase.from("profiles").update({ branch_id: null }).eq("id", userId);
    toast.success("Access revoked");
    load();
  }

  return (
    <AppLayout title="Users & Roles">
      <div className="space-y-6 max-w-6xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold">Team</h2>
            <p className="text-sm text-muted-foreground">Only admins can create new users and assign roles.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="premium"><UserPlus className="w-4 h-4" /> New user</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create user</DialogTitle></DialogHeader>
              <form onSubmit={createUser} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Full name *</Label>
                  <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Email *</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Temporary password *</Label>
                  <Input type="text" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
                  <p className="text-xs text-muted-foreground">Share with the user; they can change it after sign-in.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Role *</Label>
                    <Select value={form.role} onValueChange={(v: any) => setForm({ ...form, role: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin (Owner)</SelectItem>
                        <SelectItem value="manager">Manager</SelectItem>
                        <SelectItem value="staff">Sales Staff</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Branch</Label>
                    <Select value={form.branch_id} onValueChange={(v) => setForm({ ...form, branch_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" variant="premium" disabled={submitting}>
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create user"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground">Loading…</div>
          ) : (
            <div className="divide-y divide-border">
              <div className="grid grid-cols-12 gap-3 px-4 py-2 text-xs uppercase tracking-wide text-muted-foreground bg-muted/30">
                <div className="col-span-4">User</div>
                <div className="col-span-3">Role</div>
                <div className="col-span-3">Branch</div>
                <div className="col-span-2 text-right">Actions</div>
              </div>
              {users.map((u) => (
                <div key={u.id} className="grid grid-cols-12 gap-3 px-4 py-3 items-center">
                  <div className="col-span-4 min-w-0">
                    <p className="font-medium truncate">{u.full_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  <div className="col-span-3">
                    {u.role ? (
                      <Select value={u.role} onValueChange={(v: any) => updateRole(u.id, v)}>
                        <SelectTrigger className="h-8 w-[140px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="manager">Manager</SelectItem>
                          <SelectItem value="staff">Sales Staff</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="outline">No role</Badge>
                    )}
                  </div>
                  <div className="col-span-3">
                    <Select value={u.branch_id ?? ""} onValueChange={(v) => updateBranch(u.id, v)}>
                      <SelectTrigger className="h-8 w-[160px]"><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-2 text-right">
                    <Button size="icon" variant="ghost" onClick={() => removeUser(u.id)} title="Revoke access">
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
              {users.length === 0 && (
                <div className="p-8 text-center text-muted-foreground text-sm">No users yet.</div>
              )}
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
