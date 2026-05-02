import { useEffect, useRef, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { FileText, Upload, Download, Trash2, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

const CATEGORIES = ["title", "invoice", "contract", "id", "other"] as const;
const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

interface DocRow {
  id: string;
  name: string;
  category: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
  branch_id: string | null;
  car_id: string | null;
  customer_id: string | null;
  cars?: { make: string; model: string; year: number } | null;
  customers?: { full_name: string } | null;
}

function fmtSize(b: number | null) {
  if (!b) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

export default function Documents() {
  const { user, isAdmin } = useAuth();
  const { currentBranch } = useBranch();
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [cars, setCars] = useState<{ id: string; make: string; model: string; year: number }[]>([]);
  const [customers, setCustomers] = useState<{ id: string; full_name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: "",
    category: "other",
    car_id: "",
    customer_id: "",
    file: null as File | null,
  });

  useEffect(() => { load(); }, [currentBranch?.id]);

  async function load() {
    setLoading(true);
    const [d, c, cu] = await Promise.all([
      supabase
        .from("documents")
        .select("*, cars(make, model, year), customers(full_name)")
        .order("created_at", { ascending: false }),
      currentBranch
        ? supabase.from("cars").select("id, make, model, year").eq("branch_id", currentBranch.id).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as any[] }),
      supabase.from("customers").select("id, full_name").order("full_name"),
    ]);
    setDocs((d.data as any) ?? []);
    setCars(((c as any).data) ?? []);
    setCustomers((cu.data as any) ?? []);
    setLoading(false);
  }

  function reset() {
    setForm({ name: "", category: "other", car_id: "", customer_id: "", file: null });
    if (fileRef.current) fileRef.current.value = "";
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!form.file) return toast.error("Choose a file");
    if (!form.name.trim()) return toast.error("Name is required");
    if (form.file.size > MAX_BYTES) return toast.error("File exceeds 25 MB");

    setUploading(true);
    const ext = form.file.name.split(".").pop() ?? "bin";
    const path = `${currentBranch?.id ?? "global"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage.from("documents").upload(path, form.file, {
      contentType: form.file.type || undefined,
    });
    if (upErr) {
      setUploading(false);
      return toast.error(upErr.message);
    }
    const { error: insErr } = await supabase.from("documents").insert({
      name: form.name.trim(),
      category: form.category,
      storage_path: path,
      mime_type: form.file.type || null,
      size_bytes: form.file.size,
      branch_id: currentBranch?.id ?? null,
      car_id: form.car_id || null,
      customer_id: form.customer_id || null,
      uploaded_by: user?.id ?? null,
    });
    setUploading(false);
    if (insErr) {
      // Rollback the storage object so we don't leave orphans
      await supabase.storage.from("documents").remove([path]);
      return toast.error(insErr.message);
    }
    toast.success("Document uploaded");
    setOpen(false);
    reset();
    load();
  }

  async function download(d: DocRow) {
    const { data, error } = await supabase.storage
      .from("documents")
      .createSignedUrl(d.storage_path, 60);
    if (error || !data) return toast.error(error?.message ?? "Could not generate link");
    window.open(data.signedUrl, "_blank", "noopener");
  }

  async function remove(d: DocRow) {
    if (!confirm(`Delete "${d.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("documents").delete().eq("id", d.id);
    if (error) return toast.error(error.message);
    await supabase.storage.from("documents").remove([d.storage_path]);
    toast.success("Deleted");
    load();
  }

  const filtered = docs.filter((d) => {
    if (filterCat !== "all" && d.category !== filterCat) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      d.name.toLowerCase().includes(s) ||
      d.cars && `${d.cars.year} ${d.cars.make} ${d.cars.model}`.toLowerCase().includes(s) ||
      d.customers?.full_name?.toLowerCase().includes(s)
    );
  });

  return (
    <AppLayout title="Documents">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search documents…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant="premium" onClick={() => setOpen(true)}>
            <Upload className="w-4 h-4" /> Upload
          </Button>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="font-display text-xl font-semibold mb-1">No documents yet</h3>
            <p className="text-muted-foreground mb-4">Upload titles, invoices, contracts, and ID copies.</p>
            <Button variant="premium" onClick={() => setOpen(true)}>
              <Upload className="w-4 h-4" /> Upload first document
            </Button>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">Name</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-left p-3">Linked to</th>
                  <th className="text-left p-3">Size</th>
                  <th className="text-left p-3">Uploaded</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((d) => {
                  const canDelete = isAdmin || d.uploaded_by === user?.id;
                  return (
                    <tr key={d.id} className="hover:bg-secondary/30">
                      <td className="p-3 font-medium">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <span className="truncate">{d.name}</span>
                        </div>
                      </td>
                      <td className="p-3"><Badge variant="secondary" className="capitalize">{d.category}</Badge></td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {d.cars ? `${d.cars.year} ${d.cars.make} ${d.cars.model}` : d.customers ? d.customers.full_name : "—"}
                      </td>
                      <td className="p-3 text-sm font-mono">{fmtSize(d.size_bytes)}</td>
                      <td className="p-3 text-sm">{formatDate(d.created_at)}</td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => download(d)} title="Download">
                            <Download className="w-4 h-4" />
                          </Button>
                          {canDelete && (
                            <Button size="icon" variant="ghost" onClick={() => remove(d)} title="Delete">
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
          <form onSubmit={upload} className="space-y-3">
            <div className="space-y-1.5">
              <Label>File *</Label>
              <Input
                ref={fileRef}
                type="file"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setForm((s) => ({ ...s, file: f, name: s.name || (f?.name ?? "") }));
                }}
                required
              />
              <p className="text-xs text-muted-foreground">Max 25 MB. Files are stored privately.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Link to car</Label>
                <Select value={form.car_id} onValueChange={(v) => setForm({ ...form, car_id: v, customer_id: "" })}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.year} {c.make} {c.model}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Or link to customer</Label>
              <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v, car_id: "" })}>
                <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                <SelectContent>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium" disabled={uploading}>
                {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                Upload
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
