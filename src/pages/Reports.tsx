import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { TrendingUp, TrendingDown, Printer, FileDown, Trophy, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
  PieChart, Pie, Cell, LineChart, Line,
} from "recharts";

type Range = "daily" | "weekly" | "monthly" | "yearly" | "custom";

function toISO(d: Date) { return d.toISOString().slice(0, 10); }
function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function startOfWeek(d: Date) { const x = startOfDay(d); x.setDate(x.getDate() - x.getDay()); return x; }
function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function startOfYear(d: Date) { return new Date(d.getFullYear(), 0, 1); }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

const COLORS = ["hsl(var(--primary))", "hsl(var(--success, 142 70% 45%))", "hsl(var(--warning, 38 92% 50%))", "hsl(var(--destructive))", "hsl(var(--muted-foreground))", "hsl(var(--accent))"];

export default function Reports() {
  const { currentBranch } = useBranch();
  const [range, setRange] = useState<Range>("monthly");
  const [from, setFrom] = useState<string>(toISO(startOfMonth(new Date())));
  const [to, setTo] = useState<string>(toISO(new Date()));

  const [sales, setSales] = useState<any[]>([]);
  const [bizExpenses, setBizExpenses] = useState<any[]>([]);
  const [carExpenses, setCarExpenses] = useState<any[]>([]);
  const [repairs, setRepairs] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // All-time KPIs
  const [allRevenue, setAllRevenue] = useState(0);
  const [allExpenses, setAllExpenses] = useState(0);

  useEffect(() => {
    const now = new Date();
    if (range === "daily") { setFrom(toISO(startOfDay(now))); setTo(toISO(now)); }
    else if (range === "weekly") { setFrom(toISO(startOfWeek(now))); setTo(toISO(now)); }
    else if (range === "monthly") { setFrom(toISO(startOfMonth(now))); setTo(toISO(now)); }
    else if (range === "yearly") { setFrom(toISO(startOfYear(now))); setTo(toISO(now)); }
  }, [range]);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id, from, to]);
  useEffect(() => { if (currentBranch) loadAllTime(); }, [currentBranch?.id]);

  async function loadAllTime() {
    if (!currentBranch) return;
    const [s, b, c, r] = await Promise.all([
      supabase.from("sales").select("final_price, selling_price, discount").eq("branch_id", currentBranch.id).eq("status", "active"),
      supabase.from("business_expenses").select("amount").eq("branch_id", currentBranch.id),
      supabase.from("car_expenses").select("amount, cars!inner(branch_id)").eq("cars.branch_id", currentBranch.id),
      supabase.from("repairs").select("total_cost, cars!inner(branch_id)").eq("cars.branch_id", currentBranch.id).eq("status", "completed"),
    ]);
    const rev = (s.data ?? []).reduce((t: number, r: any) => t + Number(r.final_price ?? (Number(r.selling_price ?? 0) - Number(r.discount ?? 0))), 0);
    const exp = (b.data ?? []).reduce((t: number, r: any) => t + Number(r.amount), 0)
              + (c.data ?? []).reduce((t: number, r: any) => t + Number(r.amount), 0)
              + (r.data ?? []).reduce((t: number, r: any) => t + Number(r.total_cost ?? 0), 0);
    setAllRevenue(rev);
    setAllExpenses(exp);
  }

  async function load() {
    if (!currentBranch) return;
    setLoading(true);
    const [s, b, ce, repairsRes, cu, ap] = await Promise.all([
      supabase.from("sales")
        .select("*, cars(make, model, year, purchase_price), customers(full_name)")
        .eq("branch_id", currentBranch.id)
        .eq("status", "active")
        .gte("sale_date", from).lte("sale_date", to)
        .order("sale_date"),
      supabase.from("business_expenses")
        .select("*, business_expense_categories(name, group_name)")
        .eq("branch_id", currentBranch.id)
        .gte("expense_date", from).lte("expense_date", to),
      supabase.from("car_expenses")
        .select("amount, expense_date, cars!inner(branch_id)")
        .eq("cars.branch_id", currentBranch.id)
        .gte("expense_date", from).lte("expense_date", to),
      supabase.from("repairs")
        .select("car_id, total_cost, repair_date, cars!inner(branch_id)")
        .eq("cars.branch_id", currentBranch.id)
        .eq("status", "completed")
        .gte("repair_date", from)
        .lte("repair_date", to),
      supabase.from("customers")
        .select("id, created_at")
        .eq("branch_id", currentBranch.id)
        .gte("created_at", from).lte("created_at", to + "T23:59:59"),
      supabase.from("appointments")
        .select("id, preferred_date")
        .eq("branch_id", currentBranch.id)
        .gte("preferred_date", from).lte("preferred_date", to),
    ]);
    setSales(s.data ?? []);
    setBizExpenses(b.data ?? []);
    setCarExpenses(ce.data ?? []);
    setRepairs(repairsRes.data ?? []);
    setCustomers(cu.data ?? []);
    setAppointments(ap.data ?? []);
    setLoading(false);
  }

  const currency = currentBranch?.currency ?? "USD";

  const totals = useMemo(() => {
    const revenue = sales.reduce((t, r) => t + Number(r.final_price ?? 0), 0);
    const purchaseCosts = sales.reduce((t, r) => t + Number(r.cars?.purchase_price ?? 0), 0);
    const bizExp = bizExpenses.reduce((t, r) => t + Number(r.amount), 0);
    const carExp = carExpenses.reduce((t, r) => t + Number(r.amount), 0);
    const repairCosts = repairs.reduce((t, r) => t + Number(r.total_cost ?? 0), 0);
    const expenses = bizExp + carExp + repairCosts;
    const profit = revenue - purchaseCosts - expenses;
    return { revenue, expenses, bizExp, carExp, repairCosts, purchaseCosts, profit };
  }, [sales, bizExpenses, carExpenses, repairs]);

  // Time series buckets
  const series = useMemo(() => {
    const start = new Date(from); const end = new Date(to);
    const days = Math.max(1, Math.round((+end - +start) / 86400000) + 1);
    const useMonthly = days > 90;
    const buckets = new Map<string, { label: string; revenue: number; expenses: number; profit: number }>();
    const keyOf = (d: Date) => useMonthly ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` : toISO(d);
    if (useMonthly) {
      const cur = new Date(start.getFullYear(), start.getMonth(), 1);
      while (cur <= end) {
        const k = keyOf(cur);
        buckets.set(k, { label: cur.toLocaleDateString("en-US", { month: "short", year: "2-digit" }), revenue: 0, expenses: 0, profit: 0 });
        cur.setMonth(cur.getMonth() + 1);
      }
    } else {
      for (let i = 0; i < days; i++) {
        const d = addDays(start, i);
        const k = keyOf(d);
        buckets.set(k, { label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }), revenue: 0, expenses: 0, profit: 0 });
      }
    }
    sales.forEach((r) => { const k = keyOf(new Date(r.sale_date)); const b = buckets.get(k); if (b) b.revenue += Number(r.final_price ?? 0); });
    bizExpenses.forEach((r) => { const k = keyOf(new Date(r.expense_date)); const b = buckets.get(k); if (b) b.expenses += Number(r.amount); });
    carExpenses.forEach((r) => { const k = keyOf(new Date(r.expense_date)); const b = buckets.get(k); if (b) b.expenses += Number(r.amount); });
    repairs.forEach((r) => { const k = keyOf(new Date(r.repair_date)); const b = buckets.get(k); if (b) b.expenses += Number(r.total_cost ?? 0); });
    return [...buckets.values()].map((b) => ({ ...b, profit: b.revenue - b.expenses }));
  }, [sales, bizExpenses, carExpenses, repairs, from, to]);

  // Expense category breakdown
  const expenseBreakdown = useMemo(() => {
    const m = new Map<string, number>();
    bizExpenses.forEach((r) => {
      const k = r.business_expense_categories?.name ?? "Uncategorized";
      m.set(k, (m.get(k) ?? 0) + Number(r.amount));
    });
    if (totals.carExp > 0) m.set("Car Expenses", totals.carExp);
    if (totals.repairCosts > 0) m.set("Repairs", totals.repairCosts);
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [bizExpenses, totals.carExp, totals.repairCosts]);

  // Top cars and customers
  const topCars = useMemo(() => {
    const m = new Map<string, { name: string; revenue: number; count: number }>();
    sales.forEach((s) => {
      const k = s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model}` : "—";
      const cur = m.get(k) ?? { name: k, revenue: 0, count: 0 };
      cur.revenue += Number(s.final_price ?? 0); cur.count += 1; m.set(k, cur);
    });
    return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [sales]);

  const topCustomers = useMemo(() => {
    const m = new Map<string, { name: string; revenue: number; count: number }>();
    sales.forEach((s) => {
      const k = s.customers?.full_name ?? "Walk-in";
      const cur = m.get(k) ?? { name: k, revenue: 0, count: 0 };
      cur.revenue += Number(s.final_price ?? 0); cur.count += 1; m.set(k, cur);
    });
    return [...m.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [sales]);

  const bestMonth = useMemo(() => series.length === 0 ? null : [...series].sort((a, b) => b.profit - a.profit)[0], [series]);
  const worstMonth = useMemo(() => series.length === 0 ? null : [...series].sort((a, b) => a.profit - b.profit)[0], [series]);

  const handlePrint = () => window.print();

  return (
    <AppLayout title="Reports">
      <div className="space-y-6 max-w-7xl print:max-w-none">
        {/* All-time KPI strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:hidden">
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Revenue (all time)</p>
            <p className="tracking-tight text-2xl font-bold text-primary">{formatCurrency(allRevenue, currency)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Expenses (all time)</p>
            <p className="tracking-tight text-2xl font-bold text-warning">{formatCurrency(allExpenses, currency)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Net Profit (all time)</p>
            <p className={`tracking-tight text-2xl font-bold ${allRevenue - allExpenses >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(allRevenue - allExpenses, currency)}
            </p>
          </Card>
          <Card className="p-5 flex flex-col justify-center items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="w-full"><Printer className="w-4 h-4" /> Print</Button>
            <Button variant="outline" size="sm" onClick={handlePrint} className="w-full"><FileDown className="w-4 h-4" /> Save PDF</Button>
          </Card>
        </div>

        {/* Range controls */}
        <div className="flex flex-wrap items-end gap-3 print:hidden">
          <ToggleGroup type="single" value={range} onValueChange={(v) => v && setRange(v as Range)} variant="outline" size="sm">
            <ToggleGroupItem value="daily">Daily</ToggleGroupItem>
            <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
            <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
            <ToggleGroupItem value="yearly">Yearly</ToggleGroupItem>
            <ToggleGroupItem value="custom">Custom</ToggleGroupItem>
          </ToggleGroup>
          <div>
            <Label className="text-xs text-muted-foreground">From</Label>
            <Input type="date" className="w-40" value={from} onChange={(e) => { setRange("custom"); setFrom(e.target.value); }} />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">To</Label>
            <Input type="date" className="w-40" value={to} onChange={(e) => { setRange("custom"); setTo(e.target.value); }} />
          </div>
        </div>

        <div className="hidden print:block">
          <h1 className="tracking-tight text-3xl font-bold">{currentBranch?.name} — Financial Report</h1>
          <p className="text-sm text-muted-foreground">{formatDate(from)} → {formatDate(to)}</p>
        </div>

        {/* Period KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Revenue</p>
            <p className="tracking-tight text-2xl font-bold text-primary">{formatCurrency(totals.revenue, currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">{sales.length} sales</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Expenses</p>
            <p className="tracking-tight text-2xl font-bold text-warning">{formatCurrency(totals.expenses, currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">Biz {formatCurrency(totals.bizExp, currency)} · Car {formatCurrency(totals.carExp, currency)} · Repairs {formatCurrency(totals.repairCosts, currency)}</p>
          </Card>
          <Card className={`p-5 border ${totals.profit >= 0 ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"}`}>
            <p className="text-xs text-muted-foreground uppercase flex items-center gap-1">{totals.profit >= 0 ? <TrendingUp className="w-3 h-3 text-success" /> : <TrendingDown className="w-3 h-3 text-destructive" />}Net Profit</p>
            <p className={`tracking-tight text-2xl font-bold ${totals.profit >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(totals.profit, currency)}
            </p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Activity</p>
            <p className="text-sm">New customers: <span className="font-mono font-semibold">{customers.length}</span></p>
            <p className="text-sm">Appointments: <span className="font-mono font-semibold">{appointments.length}</span></p>
          </Card>
        </div>

        {/* Revenue vs Expenses */}
        <Card className="p-5">
          <h3 className="tracking-tight text-lg font-semibold mb-3">Revenue vs Expenses</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} formatter={(v: number) => formatCurrency(v, currency)} />
                <Legend />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" name="Revenue" />
                <Bar dataKey="expenses" fill="hsl(var(--destructive))" name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Profit trend + expense breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="tracking-tight text-lg font-semibold mb-3">Net Profit Trend</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} formatter={(v: number) => formatCurrency(v, currency)} />
                  <Line type="monotone" dataKey="profit" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="tracking-tight text-lg font-semibold mb-3">Expense Breakdown</h3>
            {expenseBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No expenses in this range.</p>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={expenseBreakdown} dataKey="value" nameKey="name" outerRadius={90} label={(e: any) => e.name}>
                      {expenseBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v, currency)} contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>

        {/* Top lists */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="tracking-tight text-lg font-semibold mb-3">Top 5 Cars Sold</h3>
            {topCars.length === 0 ? <p className="text-sm text-muted-foreground">No sales.</p> : (
              <ul className="divide-y divide-border">
                {topCars.map((c, i) => (
                  <li key={i} className="flex justify-between py-2 text-sm">
                    <span className="truncate">{c.name} <Badge variant="outline" className="ml-1">{c.count}</Badge></span>
                    <span className="font-mono font-semibold">{formatCurrency(c.revenue, currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h3 className="tracking-tight text-lg font-semibold mb-3">Top 5 Customers</h3>
            {topCustomers.length === 0 ? <p className="text-sm text-muted-foreground">No sales.</p> : (
              <ul className="divide-y divide-border">
                {topCustomers.map((c, i) => (
                  <li key={i} className="flex justify-between py-2 text-sm">
                    <span className="truncate">{c.name} <Badge variant="outline" className="ml-1">{c.count}</Badge></span>
                    <span className="font-mono font-semibold">{formatCurrency(c.revenue, currency)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* Best/worst */}
        {bestMonth && worstMonth && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 border-success/40 bg-success/5">
              <p className="text-xs uppercase text-muted-foreground flex items-center gap-1"><Trophy className="w-3 h-3 text-success" /> Best period</p>
              <p className="tracking-tight text-xl font-semibold">{bestMonth.label}</p>
              <p className="font-mono font-bold text-success">{formatCurrency(bestMonth.profit, currency)}</p>
            </Card>
            <Card className="p-5 border-destructive/40 bg-destructive/5">
              <p className="text-xs uppercase text-muted-foreground flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-destructive" /> Worst period</p>
              <p className="tracking-tight text-xl font-semibold">{worstMonth.label}</p>
              <p className="font-mono font-bold text-destructive">{formatCurrency(worstMonth.profit, currency)}</p>
            </Card>
          </div>
        )}

        {loading && <p className="text-sm text-muted-foreground">Refreshing…</p>}
      </div>
    </AppLayout>
  );
}
