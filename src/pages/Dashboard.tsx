import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { Car, DollarSign, TrendingUp, TrendingDown, Receipt, AlertTriangle, CheckSquare, Zap } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useModule } from "@/contexts/ModuleContext";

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
  lateInstallments: number;
  pendingInvoices: number;
}

export default function Dashboard() {
  const { currentBranch } = useBranch();
  const { canViewFinancials } = useAuth();
  const [stats, setStats] = useState<DashStats | null>(null);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [taskStats, setTaskStats] = useState({ pending: 0, overdue: 0 });
  const [loading, setLoading] = useState(true);
  const { isEnabled } = useModule();
  const { user } = useAuth();

  useEffect(() => {
    if (!currentBranch) return;
    loadStats();
  }, [currentBranch?.id]);

  async function loadStats() {
    if (!currentBranch) return;
    setLoading(true);
    const [carsRes, salesRes, expensesRes, repairsRes, recentRes, tasksRes, lateInstRes, pendingInvRes] = await Promise.all([
      supabase.from("cars").select("status, purchase_price").eq("branch_id", currentBranch.id),
      supabase.from("sales").select("car_id, final_price, selling_price, cars(purchase_price)").eq("branch_id", currentBranch.id).eq("status", "active"),
      supabase.from("car_expenses").select("car_id, amount, cars!inner(branch_id)").eq("cars.branch_id", currentBranch.id),
      supabase.from("repairs").select("car_id, total_cost, cars!inner(branch_id)").eq("cars.branch_id", currentBranch.id).eq("status", "completed"),
      supabase.from("sales").select("id, code, sale_date, final_price, cars(make,model,year), customers(full_name)").eq("branch_id", currentBranch.id).eq("status", "active").order("sale_date", { ascending: false }).limit(5),
      isEnabled("tasks") && user ? supabase.from("tasks").select("status, due_date").eq("assigned_to", user.id).neq("status", "done") : Promise.resolve({ data: [] }),
      isEnabled("installments") ? supabase.from("installment_payments").select("id, installment_plans!inner(branch_id)").eq("status", "late").eq("installment_plans.branch_id", currentBranch.id) : Promise.resolve({ data: [] }),
      supabase.from("invoices").select("id").in("status", ["unpaid", "partial"]).eq("branch_id", currentBranch.id),
    ]);

    const cars = carsRes.data ?? [];
    const sales = salesRes.data ?? [];
    const expenses = expensesRes.data ?? [];
    const repairs = repairsRes.data ?? [];
    const totalRevenue = sales.reduce((s, x: any) => s + Number(x.final_price ?? 0), 0);

    // Per-car expense map for accurate per-sale profit
    const exByCar: Record<string, number> = {};
    for (const e of expenses as any[]) {
      exByCar[e.car_id] = (exByCar[e.car_id] ?? 0) + Number(e.amount ?? 0);
    }
    for (const r of repairs as any[]) {
      exByCar[r.car_id] = (exByCar[r.car_id] ?? 0) + Number(r.total_cost ?? 0);
    }

    const totalRepairs = repairs.reduce((s: number, r: any) => s + Number(r.total_cost ?? 0), 0);
    const totalExpenses = expenses.reduce((s, x: any) => s + Number(x.amount ?? 0), 0) + totalRepairs;
    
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
      lateInstallments: lateInstRes.data?.length ?? 0,
      pendingInvoices: pendingInvRes.data?.length ?? 0,
    });
    setRecentSales(recentRes.data ?? []);
    
    const tasksData = tasksRes.data ?? [];
    const now = new Date();
    setTaskStats({
      pending: tasksData.length,
      overdue: tasksData.filter((t: any) => t.due_date && new Date(t.due_date) < now).length
    });
    
    setLoading(false);
  }

  const profitVariant = (stats?.netProfit ?? 0) >= 0 ? "success" : "destructive";

  return (
    <AppLayout title="Dashboard">
      <div className="space-y-6 max-w-7xl">
        {/* HERO SECTION */}
        <div className="relative w-full rounded-2xl p-8 lg:p-12 mb-8 glass-panel border border-white/10">
          <div className="relative z-20 flex flex-col justify-center">
            <Badge variant="outline" className="w-fit mb-4 bg-electric/10 text-electric border-electric/30 backdrop-blur-md">
              <Zap className="w-3 h-3 mr-1" /> Live System
            </Badge>
            <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-2 text-white neon-glow">
              Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, <br className="sm:hidden" />
              <span className="text-electric">{currentBranch?.name}</span>
            </h2>
            <p className="text-white/60 font-medium text-lg max-w-xl">Real-time overview of your high-performance dealership operations.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-children">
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
              className="glass-card"
            />
          )}
          {canViewFinancials && isEnabled("installments") && (
            <StatCard
              label="Late Installments"
              value={stats?.lateInstallments ?? "0"}
              icon={<AlertTriangle className="w-5 h-5 text-destructive" />}
              variant={(stats?.lateInstallments ?? 0) > 0 ? "destructive" : "default"}
              className="glass-card"
            />
          )}
          {canViewFinancials && (
            <StatCard
              label="Pending Invoices"
              value={stats?.pendingInvoices ?? "0"}
              icon={<Receipt className="w-5 h-5 text-yellow-600" />}
              variant={(stats?.pendingInvoices ?? 0) > 0 ? "warning" : "default"}
              className="glass-card"
            />
          )}
        </div>

        <Card className="p-6 glass-panel">
          <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-4">
            <h3 className="tracking-tight text-xl font-display font-medium text-white">Recent Sales</h3>
            <Link to="/admin/sales" className="text-sm text-electric hover:neon-glow transition-all">View all →</Link>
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
            <div className="divide-y divide-white/5">
              {recentSales.map((s: any) => (
                <div key={s.id} className="py-4 flex items-center justify-between hover:bg-white/[0.02] px-2 rounded-lg transition-colors group">
                  <div>
                    <p className="font-medium text-white group-hover:text-electric transition-colors">
                      {s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model}` : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {s.customers?.full_name ?? "Walk-in"} <span className="mx-1 opacity-50">•</span> {formatDate(s.sale_date)}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono bg-electric/10 text-electric border-electric/20 shadow-[0_0_10px_rgba(0,240,255,0.1)]">
                    {formatCurrency(s.final_price, currentBranch?.currency)}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {isEnabled("tasks") && (
          <Card className="p-6 glass-panel">
            <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-4">
              <h3 className="tracking-tight text-xl font-display font-medium text-white flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-electric" /> My Tasks
              </h3>
              <Link to="/admin/tasks" className="text-sm text-electric hover:neon-glow transition-all">Go to Tasks →</Link>
            </div>
            {loading ? (
              <p className="text-muted-foreground text-sm">Loading…</p>
            ) : taskStats.pending === 0 ? (
              <p className="text-muted-foreground">You have no pending tasks.</p>
            ) : (
              <div className="flex gap-4 items-center">
                <div className="bg-primary/10 text-primary p-4 rounded-lg flex-1 text-center">
                  <p className="text-2xl font-bold font-mono">{taskStats.pending}</p>
                  <p className="text-sm font-medium">Pending Tasks</p>
                </div>
                {taskStats.overdue > 0 && (
                  <div className="bg-destructive/10 text-destructive p-4 rounded-lg flex-1 text-center border border-destructive/20">
                    <p className="text-2xl font-bold font-mono">{taskStats.overdue}</p>
                    <p className="text-sm font-medium">Overdue</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}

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
