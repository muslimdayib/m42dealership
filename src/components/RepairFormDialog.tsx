import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { toast } from "sonner";
import { isVehicleSold, SOLD_VEHICLE_ERROR } from "@/lib/vehicle-status";

const CATEGORIES = [
  "Engine", "Transmission", "Brakes", "Suspension", "Electrical",
  "Body/Paint", "Interior", "AC/Heating", "Tires/Wheels",
  "Washing/Detailing", "Diagnostics", "Other",
];
const STATUSES = ["pending", "in_progress", "completed"];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
  repair?: any;
  defaultCarId?: string;
}

const blank = (carId?: string) => ({
  car_id: carId ?? "",
  issue_description: "",
  category: "Other",
  status: "pending",
  parts_used: "",
  parts_cost: "",
  labor_cost: "",
  mechanic_name: "",
  notes: "",
  repair_date: new Date().toISOString().slice(0, 10),
});

export function RepairFormDialog({ open, onOpenChange, onSaved, repair, defaultCarId }: Props) {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const [form, setForm] = useState(blank(defaultCarId));
  const [files, setFiles] = useState<FileList | null>(null);
  const [cars, setCars] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (repair) {
      setForm({
        car_id: repair.car_id,
        issue_description: repair.issue_description ?? "",
        category: repair.category ?? "Other",
        status: repair.status ?? "pending",
        parts_used: repair.parts_used ?? "",
        parts_cost: String(repair.parts_cost ?? ""),
        labor_cost: String(repair.labor_cost ?? ""),
        mechanic_name: repair.mechanic_name ?? "",
        notes: repair.notes ?? "",
        repair_date: repair.repair_date ?? new Date().toISOString().slice(0, 10),
      });
    } else {
      setForm(blank(defaultCarId));
    }
    setFiles(null);
  }, [open, repair, defaultCarId]);

  useEffect(() => {
    if (!open || !currentBranch) return;
    supabase.from("cars").select("id, make, model, year, code, status").eq("branch_id", currentBranch.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setCars((data ?? []).filter((c: any) => !isVehicleSold(c.status))));
  }, [open, currentBranch?.id]);

  async function uploadFiles(): Promise<string[]> {
    if (!files || files.length === 0) return [];
    const urls: string[] = [];
    for (const f of Array.from(files)) {
      const ext = f.name.split(".").pop();
      const path = `repairs/${currentBranch?.id ?? "x"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await supabase.storage.from("expense-receipts").upload(path, f);
      if (up.error) { toast.error(up.error.message); continue; }
      const { data: signed } = await supabase.storage.from("expense-receipts").createSignedUrl(path, 60 * 60 * 24 * 365);
      if (signed?.signedUrl) urls.push(signed.signedUrl);
    }
    return urls;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.car_id) return toast.error("Select a car");
    // Block sold/delivered vehicles
    const selectedCar = cars.find((c: any) => c.id === form.car_id);
    if (selectedCar && isVehicleSold(selectedCar.status)) return toast.error(SOLD_VEHICLE_ERROR);
    if (!form.issue_description.trim()) return toast.error("Describe the issue");
    setSaving(true);
    const newImages = await uploadFiles();
    const existing: string[] = Array.isArray(repair?.images) ? repair.images : [];
    const images = [...existing, ...newImages];

    const payload: any = {
      car_id: form.car_id,
      issue_description: form.issue_description.trim(),
      category: form.category,
      status: form.status,
      parts_used: form.parts_used.trim() || null,
      parts_cost: Number(form.parts_cost || 0),
      labor_cost: Number(form.labor_cost || 0),
      mechanic_name: form.mechanic_name.trim() || null,
      notes: form.notes.trim() || null,
      repair_date: form.repair_date,
      images,
    };

    const res = repair
      ? await supabase.from("repairs").update(payload).eq("id", repair.id)
      : await supabase.from("repairs").insert({ ...payload, created_by: user?.id ?? null }).select().single();

    setSaving(false);
    if (res.error) return toast.error(res.error.message);

    // Auto-create repair invoice for new repairs with cost > 0
    if (!repair && total > 0 && res.data) {
      await supabase.from("invoices").insert({
        type: "repair",
        repair_id: res.data.id,
        branch_id: currentBranch?.id ?? null,
        car_id: form.car_id,
        amount: total,
        amount_paid: form.status === "completed" ? total : 0,
        balance: form.status === "completed" ? 0 : total,
        currency: currentBranch?.currency ?? "USD",
        status: form.status === "completed" ? "paid" : "unpaid",
        issued_at: new Date().toISOString(),
        due_date: form.repair_date,
        created_by: user?.id ?? null,
      });
    }

    toast.success(repair ? "Repair updated" : "Repair logged");
    onOpenChange(false);
    onSaved();
  }

  const total = Number(form.parts_cost || 0) + Number(form.labor_cost || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{repair ? "Edit Repair" : "Log Repair"}</DialogTitle></DialogHeader>
        <form onSubmit={save} className="space-y-3">
          {!defaultCarId && (
            <div className="space-y-1.5">
              <Label>Car *</Label>
              <Select value={form.car_id} onValueChange={(v) => setForm({ ...form, car_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select a vehicle" /></SelectTrigger>
                <SelectContent>
                  {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.year} {c.make} {c.model} {c.code ? `· ${c.code}` : ""}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Problem description *</Label>
            <Textarea rows={2} value={form.issue_description} onChange={(e) => setForm({ ...form, issue_description: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Parts used</Label>
            <Textarea rows={2} value={form.parts_used} onChange={(e) => setForm({ ...form, parts_used: e.target.value })} placeholder="e.g. Brake pads x2, Oil filter" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Parts cost</Label>
              <Input type="number" step="0.01" value={form.parts_cost} onChange={(e) => setForm({ ...form, parts_cost: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Labor cost</Label>
              <Input type="number" step="0.01" value={form.labor_cost} onChange={(e) => setForm({ ...form, labor_cost: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Total</Label>
              <Input value={total.toFixed(2)} readOnly className="font-mono bg-secondary" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mechanic</Label>
              <Input value={form.mechanic_name} onChange={(e) => setForm({ ...form, mechanic_name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Date *</Label>
              <Input type="date" required value={form.repair_date} onChange={(e) => setForm({ ...form, repair_date: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Images / Receipts</Label>
            <Input type="file" accept="image/*" multiple onChange={(e) => setFiles(e.target.files)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="premium" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
