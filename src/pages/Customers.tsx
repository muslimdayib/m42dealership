import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Search, Users, UserPlus, Repeat, Crown, Eye, Trash2, ArrowUpDown, Pencil } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { CustomerEditDialog } from "@/components/CustomerEditDialog";

const schema = z.object({
  full_name: z.string().trim().min(1, "Name required").max(100),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  national_id: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type TagKey = "new" | "returning" | "vip";

export function getTag(count: number): TagKey {
  if (count >= 3) return "vip";
  if (count === 2) return "returning";
  return "new";
}

export function CustomerTag({ count }: { count: number }) {
  const tag = getTag(count);
  if (count === 0) {
    return <Badge variant="outline" className="gap-1">No purchases</Badge>;
  }
  if (tag === "vip") {
    return (
      <Badge className="bg-yellow-500 hover:bg-yellow-500/90 text-yellow-950 border-transparent gap-1">
        <Crown className="w-3 h-3" /> VIP
      </Badge>
    );
  }
  if (tag === "returning") {
    return (
      <Badge className="bg-blue-500 hover:bg-blue-500/90 text-white border-transparent gap-1">
        <Repeat className="w-3 h-3" /> Returning
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-600 hover:bg-green-600/90 text-white border-transparent gap-1">
      <UserPlus className="w-3 h-3" /> New
    </Badge>
  );
}

type SortKey = "code" | "full_name" | "created_at";

export default function Customers() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const [list, setList] = useState<any[]>([]);
  const [salesByCustomer, setSalesByCustomer] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<"all" | TagKey>("all");
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", address: "", national_id: "", notes: "" });
  const [toDelete, setToDelete] = useState<any | null>(null);
  const [toEdit, setToEdit] = useState<any | null>(null);

  useEffect(() => { load(); }, []);

  async function load() {
    const [{ data: customers, error }, { data: sales }] = await Promise.all([
      supabase.from("customers").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
      supabase.from("sales").select("customer_id"),
    ]);
    if (error) toast.error(error.message);
    setList(customers ?? []);
    const counts: Record<string, number> = {};
    (sales ?? []).forEach((s: any) => {
      if (s.customer_id) counts[s.customer_id] = (counts[s.customer_id] ?? 0) + 1;
    });
    setSalesByCustomer(counts);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try { schema.parse(form); } catch (err: any) {
      return toast.error(err.errors?.[0]?.message ?? "Invalid input");
    }
    const { error } = await supabase.from("customers").insert({
      branch_id: currentBranch?.id ?? null,
      full_name: form.full_name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      national_id: form.national_id.trim() || null,
      notes: form.notes.trim() || null,
      created_by: user?.id ?? null,
    } as any);
    if (error) return toast.error(error.message);
    toast.success("Customer added");
    setOpen(false);
    setForm({ full_name: "", email: "", phone: "", address: "", national_id: "", notes: "" });
    load();
  }

  async function confirmDelete() {
    if (!toDelete) return;
    const count = salesByCustomer[toDelete.id] ?? 0;
    // Soft-delete (preserve history). Hard-delete blocked if linked to sales.
    const { error } = await supabase
      .from("customers")
      .update({ deleted_at: new Date().toISOString() } as any)
      .eq("id", toDelete.id);
    if (error) return toast.error(error.message);
    toast.success(count > 0 ? "Customer archived (purchase history preserved)" : "Customer deleted");
    setToDelete(null);
    load();
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  }

  const filtered = useMemo(() => {
    let arr = list.filter((c) => {
      const count = salesByCustomer[c.id] ?? 0;
      if (tagFilter !== "all") {
        if (count === 0) return false;
        if (getTag(count) !== tagFilter) return false;
      }
      if (!search) return true;
      const s = search.toLowerCase();
      return (
        c.full_name?.toLowerCase().includes(s) ||
        c.email?.toLowerCase().includes(s) ||
        c.phone?.includes(s) ||
        c.code?.toLowerCase().includes(s)
      );
    });
    arr.sort((a, b) => {
      const av = a[sortKey] ?? "";
      const bv = b[sortKey] ?? "";
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [list, salesByCustomer, search, tagFilter, sortKey, sortDir]);

  return (
    <AppLayout title="Customers">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-1 gap-3 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by ID, name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={tagFilter} onValueChange={(v: any) => setTagFilter(v)}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tags</SelectItem>
                <SelectItem value="new">🟢 New</SelectItem>
                <SelectItem value="returning">🔵 Returning</SelectItem>
                <SelectItem value="vip">🟡 VIP</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button variant="premium" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Add Customer</Button>
        </div>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <Users className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No customers match.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("code")}>
                    <div className="flex items-center gap-1">ID <ArrowUpDown className="w-3 h-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer select-none" onClick={() => toggleSort("full_name")}>
                    <div className="flex items-center gap-1">Name <ArrowUpDown className="w-3 h-3" /></div>
                  </TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="hidden md:table-cell">Email</TableHead>
                  <TableHead>Tag</TableHead>
                  <TableHead className="text-right">Cars</TableHead>
                  <TableHead className="hidden lg:table-cell cursor-pointer select-none" onClick={() => toggleSort("created_at")}>
                    <div className="flex items-center gap-1">Created <ArrowUpDown className="w-3 h-3" /></div>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const count = salesByCustomer[c.id] ?? 0;
                  return (
                    <TableRow key={c.id} className="cursor-pointer" onClick={() => navigate(`/admin/customers/${c.id}`)}>
                      <TableCell className="font-mono text-xs">{c.code ?? "—"}</TableCell>
                      <TableCell className="font-medium">{c.full_name}</TableCell>
                      <TableCell className="text-sm">{c.phone ?? "—"}</TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">{c.email ?? "—"}</TableCell>
                      <TableCell><CustomerTag count={count} /></TableCell>
                      <TableCell className="text-right font-mono">{count}</TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                        {c.created_at ? new Date(c.created_at).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" onClick={() => navigate(`/admin/customers/${c.id}`)} title="View">
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setToEdit(c)} title="Edit">
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setToDelete(c)} title="Delete" className="text-destructive hover:text-destructive">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Customer</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5"><Label>Full Name *</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>National ID / Passport</Label><Input value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} /></div>
            </div>
            <div className="space-y-1.5"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} /></div>
            <DialogFooter><Button type="submit" variant="premium">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this customer?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete && (salesByCustomer[toDelete.id] ?? 0) > 0
                ? `This customer has ${salesByCustomer[toDelete.id]} purchase(s). They will be archived (hidden from the list) but their sales history will be preserved.`
                : "This action cannot be undone from the UI. The customer will be removed from the list."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CustomerEditDialog
        customer={toEdit}
        open={!!toEdit}
        onOpenChange={(o) => !o && setToEdit(null)}
        onSaved={(updated) => {
          setList((prev) => prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c)));
        }}
      />
    </AppLayout>
  );
}
