import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { Wrench } from "lucide-react";

export default function Repairs() {
  const { currentBranch } = useBranch();
  const [rows, setRows] = useState<any[]>([]);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data } = await supabase
      .from("repairs")
      .select("*, cars!inner(id, make, model, year, branch_id)")
      .eq("cars.branch_id", currentBranch.id)
      .order("repair_date", { ascending: false });
    setRows(data ?? []);
  }

  const total = rows.reduce((s, r) => s + Number(r.total_cost ?? 0), 0);

  return (
    <AppLayout title="Repairs">
      <div className="space-y-6 max-w-7xl">
        <Card className="p-6 bg-gradient-surface">
          <p className="text-sm text-muted-foreground">Total repair spend</p>
          <p className="font-display text-4xl font-bold">{formatCurrency(total, currentBranch?.currency)}</p>
        </Card>

        {rows.length === 0 ? (
          <Card className="p-12 text-center">
            <Wrench className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No repairs logged yet.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => (
              <Card key={r.id} className="p-4 hover:shadow-elegant transition-all">
                <div className="flex items-start justify-between gap-3 mb-1">
                  <Link to={`/inventory/${r.cars.id}`} className="font-display font-semibold hover:text-primary">
                    {r.cars.year} {r.cars.make} {r.cars.model}
                  </Link>
                  <span className="font-mono font-bold">{formatCurrency(r.total_cost, currentBranch?.currency)}</span>
                </div>
                <p className="text-sm">{r.issue_description}</p>
                <p className="text-xs text-muted-foreground mt-1">{formatDate(r.repair_date)} · Parts {formatCurrency(r.parts_cost, currentBranch?.currency)} · Labor {formatCurrency(r.labor_cost, currentBranch?.currency)}</p>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
