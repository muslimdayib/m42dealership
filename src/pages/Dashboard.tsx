import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { Car, DollarSign, TrendingUp, TrendingDown, Receipt, AlertTriangle } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

interface DashStats {
  totalCars: number;
  available: number;
  reserved: number;
  sold: number;
  totalSales: number;
  totalRevenue: number;
  totalExpenses: number;
  totalProfit: number;
  totalLoss: number;
  netProfit: number;
}

export default function Dashboard() {
  const { currentBranch } = useBranch();
  const { canViewFinancials } = useAuth();
  const [stats, setStats] = useState<DashStats | null>(null);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentBranch) return;
    loadStats();
  }, [currentBranch?.id]);

  async function loadStats() {
    if (!currentBranch) return;
    setLoading(true);
    const [carsRes, salesRes, expensesRes, recentRes] = await Promise.all([
      supabase.from("cars").select("status, purchase_price").eq("branch_id", currentBranch.id),
      supabase.from("sales").select("car_id, final_price, selling_price, cars(purchase_price)").eq("branch_id", currentBranch.id),
      supabase.from("car_expenses").select("car_id, amount, cars!inner(branch_id)").eq("cars.branch_id", currentBranch.id),
      supabase.from("sales").select("id, code, sale_date, final_price, cars(make,model,year), customers(full_name)").eq("branch_id", currentBranch.id).order("sale_date", { ascending: false }).limit(5),
    ]);

    const cars = carsRes.data ?? [];
    const sales = salesRes.data ?? [];
    const expenses = expensesRes.data ?? [];
    const totalRevenue = sales.reduce((s, x: any) => s + Number(x.final_price ?? 0), 0);
    const totalExpenses = expenses.reduce((s, x: any) => s + Number(x.amount ?? 0), 0);

    // Per-car expense map for accurate per-sale profit
    const exByCar: Record<string, number> = {};
    for (const e of expenses as any[]) {
      exByCar[e.car_id] = (exByCar[e.car_id] ?? 0) + Number(e.amount ?? 0);
    }
    let totalProfit = 0, totalLoss = 0;
    for (const s of sales as any[]) {
      const cost = Number(s.cars?.purchase_price ?? 0) + (exByCar[s.car_id] ?? 0);
      const p = Number(s.final_price ?? s.selling_price ?? 0) - cost;
      if (p >= 0) totalProfit += p; else totalLoss += -p;
    }
    setStats({
      totalCars: cars.length,
      available: cars.filter((c: any) => c.status === "available").length,
      reserved: cars.filter((c: any) => c.status === "reserved").length,
      sold: cars.filter((c: any) => c.status === "sold").length,
      totalSales: sales.length,
      totalRevenue,
      totalExpenses,
      totalProfit,
      totalLoss,
      netProfit: totalProfit - totalLoss,
    });
    setRecentSales(recentRes.data ?? []);
    setLoading(false);
  }

  const profitVariant = (stats?.netProfit ?? 0) >= 0 ? "success" : "destructive";

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6 max-w-7xl">
        <div>
          <h2 className="font-display text-3xl font-bold mb-1">
            Welcome to <span className="text-gold">{currentBranch?.name}</span>
          </h2>
          <p className="text-muted-foreground">Real-time overview of your dealership operations.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Inventory"
            value={stats?.totalCars ?? "—"}
            icon={<Car className="w-5 h-5" />}
            trend={stats ? `${stats.available} available · ${stats.reserved} reserved · ${stats.sold} sold` : undefined}
          />
          {canViewFinancials && (
            <StatCard
              label="Total Sales"
              value={stats?.totalSales ?? "—"}
              icon={<DollarSign className="w-5 h-5" />}
              trend="Completed transactions"
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Revenue"
              value={formatCurrency(stats?.totalRevenue, currentBranch?.currency)}
              icon={<Receipt className="w-5 h-5" />}
              variant="success"
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Total Profit"
              value={formatCurrency(stats?.totalProfit, currentBranch?.currency)}
              icon={<TrendingUp className="w-5 h-5" />}
              variant="success"
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Total Loss"
              value={formatCurrency(stats?.totalLoss, currentBranch?.currency)}
              icon={<TrendingDown className="w-5 h-5" />}
              variant={(stats?.totalLoss ?? 0) > 0 ? "destructive" : "default"}
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Total Expenses"
              value={formatCurrency(stats?.totalExpenses, currentBranch?.currency)}
              icon={<Receipt className="w-5 h-5" />}
              variant="warning"
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Net Profit"
              value={formatCurrency(stats?.netProfit, currentBranch?.currency)}
              icon={<TrendingUp className="w-5 h-5" />}
              variant={profitVariant}
              trend={(stats?.netProfit ?? 0) < 0 ? "Loss" : "After all costs"}
            />
          )}
        </div>

        <Card className="p-6 bg-card shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-xl font-semibold">Recent Sales</h3>
            <Link to="/admin/sales" className="text-sm text-primary hover:underline">View all →</Link>
          </div>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading…</p>
          ) : recentSales.length === 0 ? (
            <div className="text-center py-12">
              <DollarSign className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
              <p className="text-muted-foreground">No sales yet for this branch.</p>
              <Link to="/admin/sales" className="text-primary text-sm hover:underline mt-2 inline-block">Record first sale</Link>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {recentSales.map((s: any) => (
                <div key={s.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium">
                      {s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model}` : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.customers?.full_name ?? "Walk-in"} · {formatDate(s.sale_date)}
                    </p>
                  </div>
                  <Badge variant="secondary" className="font-mono">
                    {formatCurrency(s.final_price, currentBranch?.currency)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {canViewFinancials && (stats?.netProfit ?? 0) < 0 && (
          <Card className="p-4 border-destructive/40 bg-destructive/10 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-destructive">Net loss alert</p>
              <p className="text-sm text-muted-foreground">Your expenses exceed revenue for this branch. Review the Expenses module.</p>
            </div>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
