import { useEffect, useRef, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { Upload, Save, Loader2, Image as ImageIcon } from "lucide-react";
import { toast } from "sonner";

type Settings = {
  id?: string;
  branch_id?: string | null;
  business_name: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  footer_message: string | null;
  terms: string | null;
};

const empty: Settings = {
  business_name: "Taaj Motors", logo_url: null, address: "", phone: "", email: "",
  footer_message: "Thank you for your business!",
  terms: "All sales are final. No refunds after vehicle handover.",
};

export default function Settings() {
  const { currentBranch } = useBranch();
  const [s, setS] = useState<Settings>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { load(); }, [currentBranch?.id]);

  async function load() {
    setLoading(true);
    const branchId = currentBranch?.id ?? null;
    let { data } = branchId
      ? await supabase.from("business_settings").select("*").eq("branch_id", branchId).maybeSingle()
      : await supabase.from("business_settings").select("*").is("branch_id", null).maybeSingle();
    if (!data && branchId) {
      const { data: g } = await supabase.from("business_settings").select("*").is("branch_id", null).maybeSingle();
      data = g;
    }
    setS({ ...empty, ...(data ?? {}), branch_id: branchId } as Settings);
    setLoading(false);
  }

  async function save() {
    setSaving(true);
    const payload: any = {
      branch_id: currentBranch?.id ?? null,
      business_name: s.business_name,
      logo_url: s.logo_url,
      address: s.address,
      phone: s.phone,
      email: s.email,
      footer_message: s.footer_message,
      terms: s.terms,
    };
    // Upsert by branch_id (NULL-aware)
    const branchId = payload.branch_id;
    const existing = branchId
      ? await supabase.from("business_settings").select("id").eq("branch_id", branchId).maybeSingle()
      : await supabase.from("business_settings").select("id").is("branch_id", null).maybeSingle();
    const { error } = existing.data?.id
      ? await supabase.from("business_settings").update(payload).eq("id", existing.data.id)
      : await supabase.from("business_settings").insert(payload);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Business settings saved");
    load();
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${currentBranch?.id ?? "global"}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("logos").upload(path, file, { upsert: true });
    if (error) { setUploading(false); return toast.error(error.message); }
    const { data } = supabase.storage.from("logos").getPublicUrl(path);
    setS((prev) => ({ ...prev, logo_url: data.publicUrl }));
    setUploading(false);
    toast.success("Logo uploaded — remember to Save");
  }

  if (loading) return <AppLayout title="Settings"><div className="p-6 text-muted-foreground">Loading…</div></AppLayout>;

  return (
    <AppLayout title="Business Settings">
      <div className="space-y-6 max-w-3xl">
        <div>
          <h2 className="tracking-tight text-2xl font-bold">Business Information</h2>
          <p className="text-sm text-muted-foreground">
            Used as defaults on every receipt and invoice. {currentBranch?.name ? `Editing settings for branch: ${currentBranch.name}.` : "Editing global defaults."}
          </p>
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-md border border-border flex items-center justify-center overflow-hidden bg-muted">
              {s.logo_url
                ? <img src={s.logo_url} className="w-full h-full object-contain" alt="logo" />
                : <ImageIcon className="w-8 h-8 text-muted-foreground" />}
            </div>
            <div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={onUpload} />
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploading ? "Uploading…" : "Upload Logo"}
              </Button>
              {s.logo_url && (
                <Button variant="ghost" size="sm" onClick={() => setS({ ...s, logo_url: null })}>Remove</Button>
              )}
              <p className="text-xs text-muted-foreground mt-1">PNG or JPG. Square works best.</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Business Name *</Label>
            <Input value={s.business_name} onChange={(e) => setS({ ...s, business_name: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={s.phone ?? ""} onChange={(e) => setS({ ...s, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={s.email ?? ""} onChange={(e) => setS({ ...s, email: e.target.value })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Address</Label>
            <Textarea rows={2} value={s.address ?? ""} onChange={(e) => setS({ ...s, address: e.target.value })} />
          </div>

          <div className="space-y-1.5">
            <Label>Footer Message</Label>
            <Input value={s.footer_message ?? ""} onChange={(e) => setS({ ...s, footer_message: e.target.value })} />
          </div>

          <div className="space-y-1.5">
            <Label>Terms / Disclaimer</Label>
            <Textarea rows={2} value={s.terms ?? ""} onChange={(e) => setS({ ...s, terms: e.target.value })} />
          </div>

          <div className="flex justify-end">
            <Button variant="premium" onClick={save} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Settings
            </Button>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
