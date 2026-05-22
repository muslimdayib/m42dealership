import { useEffect, useMemo, useRef, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { FileText, Upload, Download, Trash2, Loader2, Search, Eye, Pencil, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

const MAX_BYTES = 25 * 1024 * 1024;

interface Category { id: string; name: string; is_default: boolean }
interface DocRow {
  id: string;
  code: string | null;
  name: string;
  category: string;
  category_id: string | null;
  description: string | null;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  issuing_authority: string | null;
  tags: string[];
  admin_only: boolean;
  created_at: string;
  branch_id: string | null;
  car_id: string | null;
  customer_id: string | null;
  cars?: { make: string; model: string; year: number } | null;
  customers?: { full_name: string } | null;
  document_categories?: { name: string } | null;
}

function fmtSize(b: number | null) {
  if (!b) return "—";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}

function expiryStatus(expiry: string | null): { label: string; variant: "default" | "secondary" | "destructive"; className: string } | null {
  if (!expiry) return null;
  const days = Math.floor((new Date(expiry).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", variant: "destructive", className: "" };
  if (days <= 30) return { label: `Expires in ${days}d`, variant: "default", className: "bg-warning text-warning-foreground hover:bg-warning/90" };
  return { label: "Valid", variant: "default", className: "bg-success text-success-foreground hover:bg-success/90" };
}

export default function Documents() {
  const { user, isAdmin } = useAuth();
  const { currentBranch } = useBranch();
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [cars, setCars] = useState<{ id: string; make: string; model: string; year: number }[]>([]);
  const [customers, setCustomers] = useState<{ id: string; full_name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<DocRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [previewing, setPreviewing] = useState<{ url: string; mime: string; name: string } | null>(null);
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const blank = () => ({
    name: "",
    category_id: "",
    description: "",
    issue_date: "",
    expiry_date: "",
    issuing_authority: "",
    tagsText: "",
    admin_only: false,
    car_id: "",
    customer_id: "",
    file: null as File | null,
  });
  const [form, setForm] = useState(blank());

  useEffect(() => { load(); }, [currentBranch?.id]);

  async function load() {
    setLoading(true);
    const [d, c, cu, cat] = await Promise.all([
      supabase.from("documents")
        .select("*, cars(make, model, year), customers(full_name), document_categories(name)")
        .order("created_at", { ascending: false }),
      currentBranch
        ? supabase.from("cars").select("id, make, model, year").eq("branch_id", currentBranch.id).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as any[] }),
      supabase.from("customers").select("id, full_name").order("full_name"),
      supabase.from("document_categories").select("*").order("name"),
    ]);
    if ((d as any).error) {
      toast.error("Failed to load documents: " + (d as any).error.message);
      setLoading(false);
      return;
    }
    setDocs((d.data as any) ?? []);
    setCars(((c as any).data) ?? []);
    setCustomers((cu.data as any) ?? []);
    setCats((cat.data as any) ?? []);
    setLoading(false);
  }

  function reset() {
    setForm(blank());
    setEditing(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function startEdit(d: DocRow) {
    setEditing(d);
    setForm({
      name: d.name,
      category_id: d.category_id ?? "",
      description: d.description ?? "",
      issue_date: d.issue_date ?? "",
      expiry_date: d.expiry_date ?? "",
      issuing_authority: d.issuing_authority ?? "",
      tagsText: (d.tags ?? []).join(", "),
      admin_only: d.admin_only,
      car_id: d.car_id ?? "",
      customer_id: d.customer_id ?? "",
      file: null,
    });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return toast.error("Name is required");
    if (!editing && !form.file) return toast.error("Choose a file");
    if (form.file && form.file.size > MAX_BYTES) return toast.error("File exceeds 25 MB");

    setUploading(true);
    const tags = form.tagsText.split(",").map((t) => t.trim()).filter(Boolean);
    const cat = cats.find((c) => c.id === form.category_id);

    if (editing) {
      const { error } = await supabase.from("documents").update({
        name: form.name.trim(),
        category_id: form.category_id || null,
        category: cat?.name?.toLowerCase() ?? editing.category,
        description: form.description || null,
        issue_date: form.issue_date || null,
        expiry_date: form.expiry_date || null,
        issuing_authority: form.issuing_authority || null,
        tags,
        admin_only: form.admin_only,
        car_id: form.car_id || null,
        customer_id: form.customer_id || null,
      }).eq("id", editing.id);
      setUploading(false);
      if (error) return toast.error(error.message);
      toast.success("Document updated");
    } else {
      const file = form.file!;
      const ext = file.name.split(".").pop() ?? "bin";
      const path = `${currentBranch?.id ?? "global"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file, { contentType: file.type || undefined });
      if (upErr) { setUploading(false); return toast.error(upErr.message); }
      const { error: insErr } = await supabase.from("documents").insert({
        name: form.name.trim(),
        category: cat?.name?.toLowerCase() ?? "other",
        category_id: form.category_id || null,
        description: form.description || null,
        issue_date: form.issue_date || null,
        expiry_date: form.expiry_date || null,
        issuing_authority: form.issuing_authority || null,
        tags,
        admin_only: form.admin_only,
        storage_path: path,
        mime_type: file.type || null,
        size_bytes: file.size,
        branch_id: currentBranch?.id ?? null,
        car_id: form.car_id || null,
        customer_id: form.customer_id || null,
        uploaded_by: user?.id ?? null,
      });
      setUploading(false);
      if (insErr) {
        await supabase.storage.from("documents").remove([path]);
        return toast.error(insErr.message);
      }
      toast.success("Document uploaded");
    }
    setOpen(false);
    reset();
    load();
  }

  async function getSignedUrl(d: DocRow) {
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(d.storage_path, 300);
    if (error || !data) { toast.error(error?.message ?? "Could not generate link"); return null; }
    return data.signedUrl;
  }

  async function preview(d: DocRow) {
    const url = await getSignedUrl(d);
    if (url) setPreviewing({ url, mime: d.mime_type ?? "", name: d.name });
  }

  async function download(d: DocRow) {
    const url = await getSignedUrl(d);
    if (url) window.open(url, "_blank", "noopener");
  }

  async function remove(d: DocRow) {
    if (!confirm(`Delete "${d.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("documents").delete().eq("id", d.id);
    if (error) return toast.error(error.message);
    await supabase.storage.from("documents").remove([d.storage_path]);
    toast.success("Deleted");
    load();
  }

  async function addCategory() {
    if (!newCatName.trim()) return;
    const { error } = await supabase.from("document_categories").insert({ name: newCatName.trim() });
    if (error) return toast.error(error.message);
    toast.success("Category added");
    setNewCatName("");
    setNewCatOpen(false);
    const { data } = await supabase.from("document_categories").select("*").order("name");
    setCats((data as any) ?? []);
  }

  const filtered = useMemo(() => docs.filter((d) => {
    if (filterCat !== "all" && d.category_id !== filterCat) return false;
    if (filterStatus !== "all") {
      const s = expiryStatus(d.expiry_date);
      if (filterStatus === "expired" && s?.label !== "Expired") return false;
      if (filterStatus === "expiring" && !(s?.label.startsWith("Expires"))) return false;
      if (filterStatus === "valid" && s?.label !== "Valid" && s !== null) return false;
      if (filterStatus === "valid" && d.expiry_date && s?.label !== "Valid") return false;
    }
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.code?.toLowerCase().includes(q) ||
      d.issuing_authority?.toLowerCase().includes(q) ||
      d.tags?.some((t) => t.toLowerCase().includes(q)) ||
      (d.cars && `${d.cars.year} ${d.cars.make} ${d.cars.model}`.toLowerCase().includes(q)) ||
      d.customers?.full_name?.toLowerCase().includes(q)
    );
  }), [docs, filterCat, filterStatus, search]);

  const expiringCount = docs.filter((d) => {
    const s = expiryStatus(d.expiry_date);
    return s?.label === "Expired" || s?.label.startsWith("Expires");
  }).length;

  return (
    <AppLayout title="Documents">
      <div className="space-y-6 max-w-7xl">
        {expiringCount > 0 && (
          <Card className="p-4 border-warning/40 bg-warning/10 flex items-center gap-3">
            <FileText className="w-5 h-5 text-warning" />
            <p className="text-sm">
              <strong>{expiringCount}</strong> document{expiringCount === 1 ? "" : "s"} need attention (expired or expiring within 30 days).
            </p>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex gap-3 flex-1 flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search by name, code, tags…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="valid">Valid</SelectItem>
                <SelectItem value="expiring">Expiring soon</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            {isAdmin && (
              <Button variant="outline" onClick={() => setNewCatOpen(true)}>
                <Plus className="w-4 h-4" /> Category
              </Button>
            )}
            <Button variant="premium" onClick={() => { reset(); setOpen(true); }}>
              <Upload className="w-4 h-4" /> Upload
            </Button>
          </div>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="tracking-tight text-xl font-semibold mb-1">No documents</h3>
            <p className="text-muted-foreground mb-4">Upload titles, licenses, contracts, certificates, and more.</p>
            <Button variant="premium" onClick={() => { reset(); setOpen(true); }}>
              <Upload className="w-4 h-4" /> Upload first document
            </Button>
          </Card>
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">Code</th>
                  <th className="text-left p-3">Name</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-left p-3">Linked</th>
                  <th className="text-left p-3">Expiry</th>
                  <th className="text-left p-3">Status</th>
                  <th className="text-right p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((d) => {
                  const status = expiryStatus(d.expiry_date);
                  const canDelete = isAdmin || d.uploaded_by === user?.id;
                  return (
                    <tr key={d.id} className="hover:bg-secondary/30">
                      <td className="p-3 font-mono text-xs">{d.code ?? "—"}</td>
                      <td className="p-3 font-medium">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                          <div className="min-w-0">
                            <div className="truncate">{d.name}</div>
                            {d.admin_only && <Badge variant="outline" className="text-[10px] mt-0.5">Admin only</Badge>}
                          </div>
                        </div>
                      </td>
                      <td className="p-3"><Badge variant="secondary">{d.document_categories?.name ?? d.category}</Badge></td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {d.cars ? `${d.cars.year} ${d.cars.make} ${d.cars.model}` : d.customers ? d.customers.full_name : "—"}
                      </td>
                      <td className="p-3 text-sm">{d.expiry_date ? formatDate(d.expiry_date) : "—"}</td>
                      <td className="p-3">
                        {status ? (
                          <Badge variant={status.variant} className={status.className}>{status.label}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">No expiry</span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => preview(d)} title="Preview"><Eye className="w-4 h-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => download(d)} title="Download"><Download className="w-4 h-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => startEdit(d)} title="Edit"><Pencil className="w-4 h-4" /></Button>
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

      {/* Upload / Edit dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) reset(); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? "Edit document" : "Upload document"}</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            {!editing && (
              <div className="space-y-1.5">
                <Label>File *</Label>
                <Input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setForm((s) => ({ ...s, file: f, name: s.name || (f?.name ?? "") }));
                  }}
                  required
                />
                <p className="text-xs text-muted-foreground">Max 25 MB. PDF, images, and Office docs.</p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>
                    {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Issue date</Label>
                <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Expiry date</Label>
                <Input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Issuing authority</Label>
              <Input value={form.issuing_authority} onChange={(e) => setForm({ ...form, issuing_authority: e.target.value })} placeholder="e.g. Ministry of Transport" />
            </div>
            <div className="space-y-1.5">
              <Label>Tags (comma-separated)</Label>
              <Input value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} placeholder="urgent, original, scanned" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Link to car</Label>
                <Select value={form.car_id} onValueChange={(v) => setForm({ ...form, car_id: v, customer_id: "" })}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.year} {c.make} {c.model}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Link to customer</Label>
                <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v, car_id: "" })}>
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-md border p-3">
              <div>
                <Label>Admin only</Label>
                <p className="text-xs text-muted-foreground">Hidden from staff users</p>
              </div>
              <Switch checked={form.admin_only} onCheckedChange={(v) => setForm({ ...form, admin_only: v })} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium" disabled={uploading}>
                {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                {editing ? "Save" : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add category */}
      <Dialog open={newCatOpen} onOpenChange={setNewCatOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New document category</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewCatOpen(false)}>Cancel</Button>
            <Button variant="premium" onClick={addCategory}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview */}
      <Dialog open={!!previewing} onOpenChange={(v) => !v && setPreviewing(null)}>
        <DialogContent className="max-w-5xl h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-8">
              <span className="truncate">{previewing?.name}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => previewing && window.open(previewing.url, "_blank")}>
                  <Printer className="w-4 h-4" /> Open / Print
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>
          {previewing && (
            <div className="flex-1 overflow-hidden bg-secondary rounded-md">
              {previewing.mime.startsWith("image/") ? (
                <img src={previewing.url} alt={previewing.name} className="w-full h-full object-contain" />
              ) : (
                <iframe src={previewing.url} title={previewing.name} className="w-full h-full bg-white" />
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
