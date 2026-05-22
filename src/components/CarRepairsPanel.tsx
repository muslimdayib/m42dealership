import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { Plus, Wrench, Eye } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { RepairFormDialog } from "@/components/RepairFormDialog";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline", in_progress: "secondary", completed: "default",
};

export function CarRepairsPanel({ carId, currency, readonly }: { carId: string; currency: string; readonly?: boolean }) {
  const [repairs, setRepairs] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  useEffect(() => { load(); }, [carId]);

  async function load() {
    const { data } = await supabase.from("repairs").select("*").eq("car_id", carId).order("repair_date", { ascending: false });
    setRepairs(data ?? []);
  }

  const total = repairs.reduce((s, r) => s + Number(r.total_cost ?? 0), 0);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="tracking-tight text-xl font-semibold">Repairs & Diagnostics</h3>
          <p className="text-sm text-muted-foreground">Total: <span className="font-mono font-bold">{formatCurrency(total, currency)}</span> · {repairs.length} record(s)</p>
        </div>
        {!readonly && (
          <Button variant="premium" size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus className="w-4 h-4" /> Log Repair
          </Button>
        )}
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
              <div className="flex items-start justify-between gap-3 mb-1">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-muted-foreground">{r.code}</span>
                    {r.category && <Badge variant="secondary">{r.category}</Badge>}
                    <Badge variant={STATUS_VARIANT[r.status] ?? "outline"} className="capitalize">{(r.status ?? "pending").replace("_", " ")}</Badge>
                  </div>
                  <p className="font-medium mt-1">{r.issue_description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold">{formatCurrency(r.total_cost, currency)}</span>
                  <Button asChild size="icon" variant="ghost" className="h-8 w-8"><Link to={`/admin/repairs/${r.id}`}><Eye className="w-4 h-4" /></Link></Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">{formatDate(r.repair_date)} {r.mechanic_name ? `· ${r.mechanic_name}` : ""}{r.parts_used ? ` · ${r.parts_used}` : ""}</p>
            </div>
          ))}
        </div>
      )}

      <RepairFormDialog open={open} onOpenChange={setOpen} onSaved={load} repair={editing} defaultCarId={carId} />
    </Card>
  );
}
