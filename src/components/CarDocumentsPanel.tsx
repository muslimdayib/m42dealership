import { useEffect, useRef, useState } from "react";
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
import { Upload, Download, Trash2, FileText, Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";

const MAX_BYTES = 25 * 1024 * 1024;

interface Props { carId: string }
interface Cat { id: string; name: string }
interface Doc {
  id: string; code: string | null; name: string; storage_path: string;
  mime_type: string | null; size_bytes: number | null; expiry_date: string | null;
  uploaded_by: string | null; document_categories?: { name: string } | null;
}

function status(expiry: string | null) {
  if (!expiry) return null;
  const days = Math.floor((new Date(expiry).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "Expired", className: "bg-destructive text-destructive-foreground" };
  if (days <= 30) return { label: `${days}d left`, className: "bg-warning text-warning-foreground" };
  return { label: "Valid", className: "bg-success text-success-foreground" };
}

export function CarDocumentsPanel({ carId }: Props) {
  const { user, isAdmin } = useAuth();
  const { currentBranch } = useBranch();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<{ url: string; mime: string; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ name: "", category_id: "", expiry_date: "", file: null as File | null });

  useEffect(() => { load(); }, [carId]);

  async function load() {
    const [d, c] = await Promise.all([
      supabase.from("documents")
        .select("id, code, name, storage_path, mime_type, size_bytes, expiry_date, uploaded_by, document_categories(name)")
        .eq("car_id", carId).order("created_at", { ascending: false }),
      supabase.from("document_categories").select("id, name").order("name"),
    ]);
    setDocs((d.data as any) ?? []);
    setCats((c.data as any) ?? []);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.file) return toast.error("Choose a file");
    if (!form.name.trim()) return toast.error("Name required");
    if (form.file.size > MAX_BYTES) return toast.error("Max 25 MB");
    setUploading(true);
    const cat = cats.find((c) => c.id === form.category_id);
    const ext = form.file.name.split(".").pop() ?? "bin";
    const path = `${currentBranch?.id ?? "global"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error: upErr } = await supabase.storage.from("documents").upload(path, form.file, { contentType: form.file.type || undefined });
    if (upErr) { setUploading(false); return toast.error(upErr.message); }
    const { error } = await supabase.from("documents").insert({
      name: form.name.trim(),
      category: cat?.name?.toLowerCase() ?? "other",
      category_id: form.category_id || null,
      expiry_date: form.expiry_date || null,
      storage_path: path,
      mime_type: form.file.type || null,
      size_bytes: form.file.size,
      branch_id: currentBranch?.id ?? null,
      car_id: carId,
      uploaded_by: user?.id ?? null,
    });
    setUploading(false);
    if (error) { await supabase.storage.from("documents").remove([path]); return toast.error(error.message); }
    toast.success("Uploaded");
    setOpen(false);
    setForm({ name: "", category_id: "", expiry_date: "", file: null });
    if (fileRef.current) fileRef.current.value = "";
    load();
  }

  async function getUrl(d: Doc) {
    const { data, error } = await supabase.storage.from("documents").createSignedUrl(d.storage_path, 300);
    if (error || !data) { toast.error(error?.message ?? "Could not generate link"); return null; }
    return data.signedUrl;
  }

  async function view(d: Doc) {
    const url = await getUrl(d);
    if (url) setPreview({ url, mime: d.mime_type ?? "", name: d.name });
  }

  async function download(d: Doc) {
    const url = await getUrl(d);
    if (url) window.open(url, "_blank", "noopener");
  }

  async function remove(d: Doc) {
    if (!confirm(`Delete "${d.name}"?`)) return;
    const { error } = await supabase.from("documents").delete().eq("id", d.id);
    if (error) return toast.error(error.message);
    await supabase.storage.from("documents").remove([d.storage_path]);
    toast.success("Deleted");
    load();
  }

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold">Vehicle documents</h3>
          <p className="text-xs text-muted-foreground">Title, import papers, auction invoice, inspections, etc.</p>
        </div>
        <Button variant="premium" size="sm" onClick={() => setOpen(true)}><Upload className="w-4 h-4" /> Upload</Button>
      </div>

      {docs.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
          <p className="text-sm">No documents for this vehicle yet.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {docs.map((d) => {
            const s = status(d.expiry_date);
            const canDelete = isAdmin || d.uploaded_by === user?.id;
            return (
              <div key={d.id} className="flex items-center gap-3 p-3 rounded-md border hover:bg-secondary/30">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium truncate">{d.name}</span>
                    {d.code && <span className="text-xs font-mono text-muted-foreground">{d.code}</span>}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                    {d.document_categories?.name && <Badge variant="secondary" className="text-[10px]">{d.document_categories.name}</Badge>}
                    {d.expiry_date && <span>Expires {formatDate(d.expiry_date)}</span>}
                    {s && <Badge className={`text-[10px] ${s.className}`}>{s.label}</Badge>}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => view(d)}><Eye className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => download(d)}><Download className="w-4 h-4" /></Button>
                  {canDelete && <Button size="icon" variant="ghost" onClick={() => remove(d)}><Trash2 className="w-4 h-4 text-destructive" /></Button>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Upload vehicle document</DialogTitle></DialogHeader>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-1.5">
              <Label>File *</Label>
              <Input ref={fileRef} type="file" accept=".pdf,image/*,.doc,.docx" required
                onChange={(e) => { const f = e.target.files?.[0] ?? null; setForm((s) => ({ ...s, file: f, name: s.name || (f?.name ?? "") })); }} />
            </div>
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
                  <SelectContent>{cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Expiry date</Label>
                <Input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium" disabled={uploading}>
                {uploading && <Loader2 className="w-4 h-4 animate-spin" />} Upload
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent className="max-w-5xl h-[85vh] flex flex-col">
          <DialogHeader><DialogTitle className="truncate pr-8">{preview?.name}</DialogTitle></DialogHeader>
          {preview && (
            <div className="flex-1 overflow-hidden bg-secondary rounded-md">
              {preview.mime.startsWith("image/")
                ? <img src={preview.url} alt={preview.name} className="w-full h-full object-contain" />
                : <iframe src={preview.url} title={preview.name} className="w-full h-full bg-white" />}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
