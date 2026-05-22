import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { Receipt } from "lucide-react";

export default function Expenses() {
  const { currentBranch } = useBranch();
  const [rows, setRows] = useState<any[]>([]);
  const [byCategory, setByCategory] = useState<{ name: string; total: number }[]>([]);
  const [grandTotal, setGrandTotal] = useState(0);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data } = await supabase
      .from("car_expenses")
      .select("*, expense_categories(name), cars!inner(id, make, model, year, branch_id)")
      .eq("cars.branch_id", currentBranch.id)
      .order("expense_date", { ascending: false });
    const list = data ?? [];
    setRows(list);
    setGrandTotal(list.reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0));
    const map = new Map<string, number>();
    list.forEach((e: any) => {
      const k = e.expense_categories?.name ?? "Uncategorized";
      map.set(k, (map.get(k) ?? 0) + Number(e.amount ?? 0));
    });
    setByCategory([...map.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total));
  }

  return (
    <AppLayout title="Expenses">
      <div className="space-y-6 max-w-7xl">
        <Card className="p-6 bg-gradient-surface">
          <p className="text-sm text-muted-foreground">All-branch expense total</p>
          <p className="tracking-tight text-4xl font-bold text-warning">{formatCurrency(grandTotal, currentBranch?.currency)}</p>
          <p className="text-xs text-muted-foreground mt-1">Add expenses from each car's detail page.</p>
        </Card>

        {byCategory.length > 0 && (
          <Card className="p-6">
            <h3 className="tracking-tight text-lg font-semibold mb-3">By Category</h3>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {byCategory.map((c) => (
                <div key={c.name} className="p-3 rounded-md border border-border">
                  <p className="text-xs text-muted-foreground">{c.name}</p>
                  <p className="font-mono font-semibold">{formatCurrency(c.total, currentBranch?.currency)}</p>
                </div>
              ))}
            </div>
          </Card>
        )}

        {rows.length === 0 ? (
          <Card className="p-12 text-center">
            <Receipt className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No expenses logged yet.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">Date</th>
                  <th className="text-left p-3">Vehicle</th>
                  <th className="text-left p-3">Category</th>
                  <th className="text-left p-3">Description</th>
                  <th className="text-right p-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-secondary/30">
                    <td className="p-3 text-sm">{formatDate(r.expense_date)}</td>
                    <td className="p-3"><Link to={`/admin/inventory/${r.cars.id}`} className="hover:text-primary">{r.cars.year} {r.cars.make} {r.cars.model}</Link></td>
                    <td className="p-3"><Badge variant="secondary">{r.expense_categories?.name ?? "—"}</Badge></td>
                    <td className="p-3 text-sm text-muted-foreground">{r.description ?? "—"}</td>
                    <td className="p-3 text-right font-mono font-semibold">{formatCurrency(r.amount, currentBranch?.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
