import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Pencil, Trash2, Star, Globe } from "lucide-react";
import { toast } from "sonner";

type SourceForm = {
  name: string; country: string; website: string;
  contact_person: string; contact_phone: string; contact_email: string;
  account_number: string; rating: string; is_active: boolean; notes: string;
};

const empty: SourceForm = {
  name: "", country: "", website: "", contact_person: "",
  contact_phone: "", contact_email: "", account_number: "",
  rating: "5", is_active: true, notes: "",
};

export default function AuctionSources() {
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<SourceForm>(empty);

  useEffect(() => { load(); }, []);
  async function load() {
    const { data, error } = await (supabase as any).from("auction_sources").select("*").order("created_at", { ascending: false });
    if (error) return toast.error(error.message);
    setRows(data ?? []);
  }

  function openCreate() { setEditing(null); setForm(empty); setOpen(true); }
  function openEdit(r: any) {
    setEditing(r);
    setForm({
      name: r.name ?? "", country: r.country ?? "", website: r.website ?? "",
      contact_person: r.contact_person ?? "", contact_phone: r.contact_phone ?? "",
      contact_email: r.contact_email ?? "", account_number: r.account_number ?? "",
      rating: String(r.rating ?? 5), is_active: !!r.is_active, notes: r.notes ?? "",
    });
    setOpen(true);
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Name is required");
    const payload: any = {
      name: form.name.trim(),
      country: form.country.trim() || null,
      website: form.website.trim() || null,
      contact_person: form.contact_person.trim() || null,
      contact_phone: form.contact_phone.trim() || null,
      contact_email: form.contact_email.trim() || null,
      account_number: form.account_number.trim() || null,
      rating: Number(form.rating) || null,
      is_active: form.is_active,
      notes: form.notes.trim() || null,
    };
    const q = editing
      ? (supabase as any).from("auction_sources").update(payload).eq("id", editing.id)
      : (supabase as any).from("auction_sources").insert(payload);
    const { error } = await q;
    if (error) return toast.error(error.message);
    toast.success(editing ? "Auction house updated" : "Auction house added");
    setOpen(false); load();
  }
  async function remove(r: any) {
    if (!confirm(`Delete ${r.name}?`)) return;
    const { error } = await (supabase as any).from("auction_sources").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted"); load();
  }

  return (
    <AppLayout title="Auction Houses">
      <div className="space-y-6 max-w-6xl">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Auction Houses</h2>
            <p className="text-sm text-muted-foreground">Manage where you source vehicles from.</p>
          </div>
          <Button variant="premium" onClick={openCreate}><Plus className="w-4 h-4" /> Add Auction House</Button>
        </div>

        {rows.length === 0 ? (
          <Card className="p-12 text-center">
            <Globe className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No auction houses yet.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.code}</TableCell>
                    <TableCell className="font-medium">
                      {r.name}
                      {r.website && <a href={r.website} target="_blank" rel="noreferrer" className="ml-2 text-xs text-primary underline">site</a>}
                    </TableCell>
                    <TableCell>{r.country ?? "—"}</TableCell>
                    <TableCell className="text-sm">
                      {r.contact_person && <div>{r.contact_person}</div>}
                      {r.contact_phone && <div className="text-muted-foreground">{r.contact_phone}</div>}
                    </TableCell>
                    <TableCell>
                      <div className="flex">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`w-4 h-4 ${i < (r.rating ?? 0) ? "fill-warning text-warning" : "text-muted-foreground"}`} />
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.is_active ? "default" : "secondary"}>{r.is_active ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(r)}><Pencil className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => remove(r)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>{editing ? "Edit Auction House" : "Add Auction House"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Country</Label><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
              <div className="col-span-2"><Label>Website</Label><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder="https://" /></div>
              <div><Label>Contact Person</Label><Input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} /></div>
              <div><Label>Account Number</Label><Input value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
              <div><Label>Email</Label><Input type="email" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} /></div>
              <div><Label>Rating (1-5)</Label><Input type="number" min={1} max={5} value={form.rating} onChange={(e) => setForm({ ...form, rating: e.target.value })} /></div>
              <div className="flex items-center gap-2 pt-6"><Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} /><Label>Active</Label></div>
            </div>
            <div><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">{editing ? "Save" : "Add"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
