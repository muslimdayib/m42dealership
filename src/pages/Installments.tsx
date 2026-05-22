import { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { StatCard } from "@/components/StatCard";
import { Wallet, AlertTriangle, CalendarClock, TrendingUp, Eye, Search } from "lucide-react";

type Row = {
  plan: any;
  paid: number;
  remaining: number;
  next_due?: string;
  next_amount?: number;
  overdue_count: number;
  status: "active" | "completed" | "overdue" | "defaulted";
};

export default function Installments() {
  const { currentBranch } = useBranch();
  const navigate = useNavigate();
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCancelled, setShowCancelled] = useState(false);
  const cur = currentBranch?.currency;

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  const isFormOpen = useRef(false);

  // Realtime: auto-reload when installment data changes
  useEffect(() => {
    if (!currentBranch) return;
    const channel = supabase
      .channel("installments-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "installment_plans" }, () => {
        if (!isFormOpen.current) {
          load();
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "installment_payments" }, () => {
        if (!isFormOpen.current) {
          load();
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data: plans } = await supabase
      .from("installment_plans")
      .select("*, customers(full_name, code), cars(make, model, year, code)")
      .order("created_at", { ascending: false });
    const ids = (plans ?? []).map((p: any) => p.id);
    const { data: pays } = ids.length
      ? await supabase.from("installment_payments").select("*").in("plan_id", ids)
      : { data: [] as any[] };
    const today = new Date().toISOString().slice(0, 10);
    const out: Row[] = (plans ?? []).map((plan: any) => {
      const list = (pays ?? []).filter((p: any) => p.plan_id === plan.id);
      const paid = list.reduce((s, p) => s + Number(p.amount_paid ?? 0), 0) + Number(plan.down_payment ?? 0);
      const remaining = Math.max(0, Number(plan.total_price ?? 0) - paid);
      const upcoming = list.filter((p) => p.status !== "paid").sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
      const overdue_count = list.filter((p) => p.status !== "paid" && p.due_date < today).length;
      const all_paid = list.every((p) => p.status === "paid");
      const status: Row["status"] = all_paid && list.length > 0 ? "completed"
        : overdue_count >= 3 ? "defaulted"
        : overdue_count > 0 ? "overdue"
        : "active";
      return {
        plan, paid, remaining, overdue_count, status,
        next_due: upcoming?.due_date,
        next_amount: upcoming ? Number(upcoming.amount_due) - Number(upcoming.amount_paid ?? 0) : undefined,
      };
    });
    setRows(out);
  }

  const filtered = useMemo(() => rows.filter((r) => {
    if (!showCancelled && r.plan.status === "cancelled") return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const t = `${r.plan.code} ${r.plan.customers?.full_name ?? ""} ${r.plan.cars?.make ?? ""} ${r.plan.cars?.model ?? ""}`.toLowerCase();
      if (!t.includes(q)) return false;
    }
    return true;
  }), [rows, search, statusFilter, showCancelled]);

  const summary = useMemo(() => {
    const today = new Date();
    const weekFromNow = new Date(today.getTime() + 7 * 86400000).toISOString().slice(0, 10);
    const todayStr = today.toISOString().slice(0, 10);
    const startMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
    const endMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().slice(0, 10);
    let active = 0, outstanding = 0, dueWeek = 0, overdue = 0, expectedMonth = 0;
    for (const r of rows) {
      if (r.status === "active" || r.status === "overdue") active++;
      outstanding += r.remaining;
      overdue += r.overdue_count;
    }
    return { active, outstanding, dueWeek, overdue, expectedMonth, todayStr, weekFromNow, startMonth, endMonth };
  }, [rows]);

  return (
    <AppLayout title="Installments">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Installments</h2>
            <p className="text-sm text-muted-foreground">Track payment plans, schedules, and outstanding balances.</p>
          </div>
          <Button
            variant={showCancelled ? "secondary" : "outline"}
            size="sm"
            onClick={() => setShowCancelled(!showCancelled)}
          >
            {showCancelled ? "Hide Cancelled" : "Show Cancelled"}
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard className="glass-card" label="Active Plans" value={summary.active} icon={<Wallet className="w-5 h-5 text-electric" />} />
          <StatCard className="glass-card" label="Outstanding" value={formatCurrency(summary.outstanding, cur)} icon={<TrendingUp className="w-5 h-5 text-warning" />} variant="warning" />
          <StatCard className="glass-card" label="Overdue Payments" value={summary.overdue} icon={<AlertTriangle className="w-5 h-5 text-destructive" />} variant={summary.overdue > 0 ? "destructive" : "default"} />
          <StatCard className="glass-card" label="Total Plans" value={rows.length} icon={<CalendarClock className="w-5 h-5 text-electric" />} />
        </div>

        <Card className="p-4 glass-panel border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by ID, customer, car…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="defaulted">Defaulted</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center glass-panel border-white/5">
            <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
              <Wallet className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground font-medium text-lg">No installment plans match your criteria.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden glass-panel border-white/5">
            <Table>
              <TableHeader className="glass-header">
                <TableRow className="border-white/10 hover:bg-white/5">
                  <TableHead className="text-white/70">Plan</TableHead>
                  <TableHead className="text-white/70">Customer</TableHead>
                  <TableHead className="text-white/70">Car</TableHead>
                  <TableHead className="text-right text-white/70">Total</TableHead>
                  <TableHead className="text-right text-white/70">Paid</TableHead>
                  <TableHead className="text-right text-electric font-medium">Balance</TableHead>
                  <TableHead className="text-white/70">Next Due</TableHead>
                  <TableHead className="text-white/70">Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.plan.id} className="cursor-pointer border-white/5 hover:bg-white/[0.03] transition-colors" onClick={() => navigate(`/admin/installments/${r.plan.id}`)}>
                    <TableCell className="font-mono text-xs text-muted-foreground group-hover:text-electric transition-colors">{r.plan.code}</TableCell>
                    <TableCell className="text-white">{r.plan.customers?.full_name ?? "—"}</TableCell>
                    <TableCell className="text-white group-hover:neon-glow transition-all">{r.plan.cars ? `${r.plan.cars.year} ${r.plan.cars.make} ${r.plan.cars.model}` : "—"}</TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground">{formatCurrency(r.plan.total_price, cur)}</TableCell>
                    <TableCell className="text-right font-mono text-success">{formatCurrency(r.paid, cur)}</TableCell>
                    <TableCell className="text-right font-mono font-medium text-electric neon-glow">{formatCurrency(r.remaining, cur)}</TableCell>
                    <TableCell className="text-sm">{r.next_due ? formatDate(r.next_due) : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Button size="icon" variant="ghost" className="hover:text-electric transition-colors" onClick={() => navigate(`/admin/installments/${r.plan.id}`)}>
                        <Eye className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}

function StatusBadge({ status }: { status: Row["status"] }) {
  const map: Record<string, string> = {
    active: "bg-electric/10 text-electric border-electric/30 shadow-[0_0_10px_rgba(0,240,255,0.1)]",
    completed: "bg-success/10 text-success border-success/30 shadow-[0_0_10px_rgba(16,185,129,0.1)]",
    overdue: "bg-warning/10 text-warning border-warning/30 shadow-[0_0_10px_rgba(245,158,11,0.1)]",
    defaulted: "bg-destructive/10 text-destructive border-destructive/30 shadow-[0_0_10px_rgba(225,29,72,0.1)]",
  };
  return <Badge variant="outline" className={`capitalize ${map[status]}`}>{status}</Badge>;
}
