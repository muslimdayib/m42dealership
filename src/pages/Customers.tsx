import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Search, Users, Mail, Phone, UserPlus, Repeat, Crown } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  full_name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(2000).optional(),
});

type TagKey = "new" | "returning" | "vip";

function getTag(count: number): TagKey {
  if (count >= 3) return "vip";
  if (count === 2) return "returning";
  return "new";
}

function CustomerTag({ count }: { count: number }) {
  const tag = getTag(count);
  if (tag === "vip") {
    return (
      <Badge className="bg-yellow-500 hover:bg-yellow-500/90 text-yellow-950 border-transparent gap-1">
        <Crown className="w-3 h-3" /> VIP Customer
      </Badge>
    );
  }
  if (tag === "returning") {
    return (
      <Badge className="bg-blue-500 hover:bg-blue-500/90 text-white border-transparent gap-1">
        <Repeat className="w-3 h-3" /> Returning Customer
      </Badge>
    );
  }
  return (
    <Badge className="bg-green-600 hover:bg-green-600/90 text-white border-transparent gap-1">
      <UserPlus className="w-3 h-3" /> New Customer
    </Badge>
  );
}

export default function Customers() {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const [list, setList] = useState<any[]>([]);
  const [salesByCustomer, setSalesByCustomer] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<"all" | TagKey>("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", address: "", notes: "" });

  useEffect(() => { load(); }, []);

  async function load() {
    const [{ data: customers }, { data: sales }] = await Promise.all([
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("sales").select("customer_id"),
    ]);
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
      notes: form.notes.trim() || null,
      created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Customer added");
    setOpen(false);
    setForm({ full_name: "", email: "", phone: "", address: "", notes: "" });
    load();
  }

  const filtered = useMemo(() => list.filter((c) => {
    const count = salesByCustomer[c.id] ?? 0;
    if (tagFilter !== "all" && getTag(count) !== tagFilter) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return c.full_name.toLowerCase().includes(s) || c.email?.toLowerCase().includes(s) || c.phone?.includes(s);
  }), [list, salesByCustomer, search, tagFilter]);

  return (
    <AppLayout title="Customers">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex flex-1 gap-3 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={tagFilter} onValueChange={(v: any) => setTagFilter(v)}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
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
            <table className="w-full">
              <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">Name</th>
                  <th className="text-left p-3">Contact</th>
                  <th className="text-left p-3">Tag</th>
                  <th className="text-right p-3">Purchases</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((c) => {
                  const count = salesByCustomer[c.id] ?? 0;
                  return (
                    <tr key={c.id} className="hover:bg-secondary/30">
                      <td className="p-3">
                        <div className="font-medium">{c.full_name}</div>
                        {c.address && <div className="text-xs text-muted-foreground">{c.address}</div>}
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {c.email && <div className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> {c.email}</div>}
                        {c.phone && <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {c.phone}</div>}
                      </td>
                      <td className="p-3"><CustomerTag count={count} /></td>
                      <td className="p-3 text-right font-mono">{count}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
            <div className="space-y-1.5"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            <div className="space-y-1.5"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={3} /></div>
            <DialogFooter><Button type="submit" variant="premium">Save</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
