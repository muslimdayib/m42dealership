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
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, UserPlus, Loader2, Pencil, Search, ShieldCheck, UserX, UserCheck, Mail } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { ALL_ROLES, type AppRole, ROLE_PERMISSIONS, PERMISSION_LABELS } from "@/lib/permissions";

const inviteSchema = z.object({
  full_name: z.string().trim().min(1, "Name required").max(100),
  email: z.string().trim().email("Invalid email").max(255),
  role: z.enum(["admin", "manager", "staff", "accountant", "viewer"]),
});

interface UserRow {
  id: string;
  full_name: string | null;
  email: string | null;
  branch_id: string | null;
  is_active: boolean;
  branches?: { name: string } | null;
  role: AppRole | null;
}

const roleBadgeColor: Record<string, string> = {
  admin: "bg-red-100 text-red-800 border-red-200",
  manager: "bg-blue-100 text-blue-800 border-blue-200",
  staff: "bg-green-100 text-green-800 border-green-200",
  accountant: "bg-purple-100 text-purple-800 border-purple-200",
  viewer: "bg-gray-100 text-gray-800 border-gray-200",
};

export default function Users() {
  const { branches } = useBranch();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    role: "staff" as AppRole,
    branch_id: "",
  });

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: "",
    email: "",
    role: "staff" as AppRole,
    branch_id: "",
    is_active: true,
  });
  const [editSubmitting, setEditSubmitting] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    console.log("[Users] Loading users...");

    const [{ data: profiles, error: profErr }, { data: roles, error: roleErr }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, email, branch_id, is_active, branches(name)"),
      supabase.from("user_roles").select("user_id, role"),
    ]);

    if (profErr) console.error("[Users] Profiles fetch error:", profErr.message);
    if (roleErr) console.error("[Users] Roles fetch error:", roleErr.message);

    const roleMap = new Map((roles ?? []).map((r: any) => [r.user_id, r.role]));
    const mapped = ((profiles ?? []) as any[]).map((p) => ({
      ...p,
      role: roleMap.get(p.id) ?? null,
      is_active: p.is_active ?? true,
    }));

    console.log("[Users] Loaded", mapped.length, "users");
    setUsers(mapped);
    setLoading(false);
  }

  // ─── Invite User (magic link) ─────────────────────────────────────
  async function inviteUser(e: React.FormEvent) {
    e.preventDefault();
    const parsed = inviteSchema.safeParse({
      full_name: form.full_name,
      email: form.email,
      role: form.role,
    });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }

    setSubmitting(true);
    console.log("[Users] Inviting user:", parsed.data);

    const { error } = await supabase.auth.signInWithOtp({
      email: parsed.data.email,
      options: {
        shouldCreateUser: true,
        data: {
          full_name: parsed.data.full_name,
          role: parsed.data.role,
        },
      },
    });

    setSubmitting(false);

    if (error) {
      console.error("[Users] Invite failed:", error.message);
      toast.error(`Invite failed: ${error.message}`);
      return;
    }

    console.log("[Users] Invitation sent to:", parsed.data.email);
    toast.success(`Invitation sent to ${parsed.data.email}. They will receive a login link.`);
    setCreateOpen(false);
    setForm({ full_name: "", email: "", role: "staff", branch_id: "" });
    // Reload after a short delay to allow trigger to create profile
    setTimeout(() => load(), 2000);
  }

  // ─── Edit User ────────────────────────────────────────────────────
  function openEditDialog(u: UserRow) {
    setEditUser(u);
    setEditForm({
      full_name: u.full_name ?? "",
      email: u.email ?? "",
      role: u.role ?? "staff",
      branch_id: u.branch_id ?? "",
      is_active: u.is_active,
    });
    setEditOpen(true);
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;

    if (!editForm.full_name.trim()) {
      toast.error("Name is required");
      return;
    }

    setEditSubmitting(true);
    console.log("[Users] Updating user:", editUser.id, editForm);

    const { data, error } = await supabase.functions.invoke("admin-update-user", {
      body: {
        user_id: editUser.id,
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
        role: editForm.role,
        branch_id: editForm.branch_id || null,
        is_active: editForm.is_active,
      },
    });

    setEditSubmitting(false);

    if (error) {
      console.error("[Users] Update network error:", error.message);
      toast.error(`Request failed: ${error.message}`);
      return;
    }

    if (data?.error) {
      console.error("[Users] Update returned error:", data.error);
      toast.error(data.error);
      return;
    }

    console.log("[Users] User updated:", editUser.id);
    toast.success("User updated successfully");
    setEditOpen(false);
    setEditUser(null);
    load();
  }

  // ─── Delete User ──────────────────────────────────────────────────
  async function deleteUser(userId: string) {
    if (!confirm("Are you sure you want to permanently delete this user? This cannot be undone.")) return;

    console.log("[Users] Deleting user:", userId);
    const { data, error } = await supabase.functions.invoke("admin-delete-user", {
      body: { user_id: userId },
    });

    if (error) {
      console.error("[Users] Delete network error:", error.message);
      toast.error(`Request failed: ${error.message}`);
      return;
    }

    if (data?.error) {
      console.error("[Users] Delete returned error:", data.error);
      toast.error(data.error);
      return;
    }

    console.log("[Users] User deleted:", userId);
    toast.success("User deleted");
    load();
  }

  // ─── Inline role change (quick action) ────────────────────────────
  async function updateRoleInline(userId: string, role: AppRole) {
    console.log("[Users] Updating role inline:", userId, "→", role);

    const { data, error } = await supabase.functions.invoke("admin-update-user", {
      body: { user_id: userId, role },
    });

    if (error || data?.error) {
      console.error("[Users] Inline role update failed:", error?.message ?? data?.error);
      toast.error(data?.error ?? error?.message ?? "Failed to update role");
      return;
    }

    toast.success("Role updated");
    load();
  }

  // ─── Filtered users ──────────────────────────────────────────────
  const filteredUsers = users.filter((u) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (
      (u.full_name?.toLowerCase().includes(q)) ||
      (u.email?.toLowerCase().includes(q)) ||
      (u.role?.toLowerCase().includes(q))
    );
  });

  // ─── Permission preview for role ──────────────────────────────────
  function PermissionPreview({ role }: { role: AppRole }) {
    const perms = ROLE_PERMISSIONS[role] ?? [];
    return (
      <div className="flex flex-wrap gap-1 mt-2">
        {perms.map((p) => (
          <Badge key={p} variant="outline" className="text-[10px] py-0">
            {PERMISSION_LABELS[p]}
          </Badge>
        ))}
      </div>
    );
  }

  return (
    <AppLayout title="Users & Roles">
      <div className="space-y-6 max-w-6xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Team</h2>
            <p className="text-sm text-muted-foreground">Manage users, roles, and permissions.</p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button variant="premium"><Mail className="w-4 h-4" /> Invite user</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader><DialogTitle>Invite user</DialogTitle></DialogHeader>
              <p className="text-sm text-muted-foreground">Send a magic login link to the user's email. Once they sign in, come back here to assign their role.</p>
              <form onSubmit={inviteUser} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Full name *</Label>
                  <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
                </div>
                <div className="space-y-1.5">
                  <Label>Email *</Label>
                  <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Initial role</Label>
                    <Select value={form.role} onValueChange={(v: any) => setForm({ ...form, role: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ALL_ROLES.map((r) => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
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
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-xs font-medium text-muted-foreground mb-1">Permissions for {ALL_ROLES.find(r => r.value === form.role)?.label}:</p>
                  <PermissionPreview role={form.role} />
                </div>
                <DialogFooter>
                  <Button type="submit" variant="premium" disabled={submitting}>
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Mail className="w-4 h-4 mr-1" /> Send invite</>}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Users list */}
        <Card className="overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-muted-foreground flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin" /> Loading users…
            </div>
          ) : (
            <div className="divide-y divide-border">
              <div className="grid grid-cols-12 gap-3 px-4 py-2 text-xs uppercase tracking-wide text-muted-foreground bg-muted/30">
                <div className="col-span-3">User</div>
                <div className="col-span-2">Role</div>
                <div className="col-span-2">Branch</div>
                <div className="col-span-2">Status</div>
                <div className="col-span-3 text-right">Actions</div>
              </div>
              {filteredUsers.map((u) => (
                <div key={u.id} className={`grid grid-cols-12 gap-3 px-4 py-3 items-center ${!u.is_active ? "opacity-60" : ""}`}>
                  <div className="col-span-3 min-w-0">
                    <p className="font-medium truncate">{u.full_name ?? "—"}</p>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                  <div className="col-span-2">
                    {u.role ? (
                      <Select value={u.role} onValueChange={(v: any) => updateRoleInline(u.id, v)}>
                        <SelectTrigger className="h-8 w-[130px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ALL_ROLES.map((r) => (
                            <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Badge variant="outline">No role</Badge>
                    )}
                  </div>
                  <div className="col-span-2">
                    <span className="text-sm truncate">{u.branches?.name ?? "—"}</span>
                  </div>
                  <div className="col-span-2">
                    {u.is_active ? (
                      <Badge className="bg-green-100 text-green-800 border-green-200">Active</Badge>
                    ) : (
                      <Badge className="bg-red-100 text-red-800 border-red-200">Inactive</Badge>
                    )}
                  </div>
                  <div className="col-span-3 flex justify-end gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openEditDialog(u)} title="Edit user">
                      <Pencil className="w-4 h-4" />
                    </Button>
                    {u.id !== currentUser?.id && (
                      <Button size="icon" variant="ghost" onClick={() => deleteUser(u.id)} title="Delete user">
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && (
                <div className="p-8 text-center text-muted-foreground text-sm">
                  {searchTerm ? "No users match your search." : "No users yet."}
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Edit dialog */}
        <Dialog open={editOpen} onOpenChange={(val) => { if (!val) setEditUser(null); setEditOpen(val); }}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Edit user</DialogTitle></DialogHeader>
            {editUser && (
              <form onSubmit={saveEdit} className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Full name</Label>
                  <Input value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <Select value={editForm.role} onValueChange={(v: any) => setEditForm({ ...editForm, role: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ALL_ROLES.map((r) => (
                          <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Branch</Label>
                    <Select value={editForm.branch_id} onValueChange={(v) => setEditForm({ ...editForm, branch_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select branch" /></SelectTrigger>
                      <SelectContent>
                        {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center gap-3 py-2">
                  <Label className="flex-1">Account status</Label>
                  <Button
                    type="button"
                    variant={editForm.is_active ? "default" : "destructive"}
                    size="sm"
                    onClick={() => setEditForm({ ...editForm, is_active: !editForm.is_active })}
                  >
                    {editForm.is_active ? (
                      <><UserCheck className="w-4 h-4 mr-1" /> Active</>
                    ) : (
                      <><UserX className="w-4 h-4 mr-1" /> Inactive</>
                    )}
                  </Button>
                </div>
                <div className="rounded-md bg-muted/50 p-3">
                  <p className="text-xs font-medium text-muted-foreground mb-1">Permissions for {ALL_ROLES.find(r => r.value === editForm.role)?.label}:</p>
                  <PermissionPreview role={editForm.role} />
                </div>
                <DialogFooter>
                  <Button type="submit" variant="premium" disabled={editSubmitting}>
                    {editSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save changes"}
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
}
