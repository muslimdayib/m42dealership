import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Wrench } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";

export function CarRepairsPanel({ carId, currency }: { carId: string; currency: string }) {
  const { user } = useAuth();
  const [repairs, setRepairs] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ issue_description: "", parts_used: "", parts_cost: "", labor_cost: "", repair_date: new Date().toISOString().slice(0, 10) });

  useEffect(() => { load(); }, [carId]);

  async function load() {
    const { data } = await supabase.from("repairs").select("*").eq("car_id", carId).order("repair_date", { ascending: false });
    setRepairs(data ?? []);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.issue_description.trim()) return toast.error("Describe the issue");
    const { error } = await supabase.from("repairs").insert({
      car_id: carId,
      issue_description: form.issue_description.trim(),
      parts_used: form.parts_used.trim() || null,
      parts_cost: Number(form.parts_cost || 0),
      labor_cost: Number(form.labor_cost || 0),
      repair_date: form.repair_date,
      created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Repair logged");
    setOpen(false);
    setForm({ issue_description: "", parts_used: "", parts_cost: "", labor_cost: "", repair_date: new Date().toISOString().slice(0, 10) });
    load();
  }

  const total = repairs.reduce((s, r) => s + Number(r.total_cost ?? 0), 0);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-display text-xl font-semibold">Repairs</h3>
          <p className="text-sm text-muted-foreground">Total: <span className="font-mono font-bold">{formatCurrency(total, currency)}</span></p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button variant="premium" size="sm"><Plus className="w-4 h-4" /> Log Repair</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Log Repair</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Issue Description *</Label>
                <Textarea value={form.issue_description} onChange={(e) => setForm({ ...form, issue_description: e.target.value })} required rows={2} />
              </div>
              <div className="space-y-1.5">
                <Label>Parts Used</Label>
                <Input value={form.parts_used} onChange={(e) => setForm({ ...form, parts_used: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Parts Cost</Label>
                  <Input type="number" step="0.01" value={form.parts_cost} onChange={(e) => setForm({ ...form, parts_cost: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Labor Cost</Label>
                  <Input type="number" step="0.01" value={form.labor_cost} onChange={(e) => setForm({ ...form, labor_cost: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={form.repair_date} onChange={(e) => setForm({ ...form, repair_date: e.target.value })} />
              </div>
              <DialogFooter><Button type="submit" variant="premium">Save</Button></DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {repairs.length === 0 ? (
        <div className="text-center py-10">
          <Wrench className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">No repairs logged.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {repairs.map((r) => (
            <div key={r.id} className="p-3 rounded-md border border-border">
              <div className="flex items-start justify-between mb-1">
                <p className="font-medium">{r.issue_description}</p>
                <span className="font-mono font-semibold">{formatCurrency(r.total_cost, currency)}</span>
              </div>
              <p className="text-xs text-muted-foreground">{formatDate(r.repair_date)} {r.parts_used ? `· ${r.parts_used}` : ""}</p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
