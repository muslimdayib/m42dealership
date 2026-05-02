import { useEffect, useMemo, useState } from "react";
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
  const cur = currentBranch?.currency;

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data: plans } = await supabase
      .from("installment_plans")
      .select("*, customers(full_name, code), cars(make, model, year, code)")
      .eq("branch_id", currentBranch.id)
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
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const t = `${r.plan.code} ${r.plan.customers?.full_name ?? ""} ${r.plan.cars?.make ?? ""} ${r.plan.cars?.model ?? ""}`.toLowerCase();
      if (!t.includes(q)) return false;
    }
    return true;
  }), [rows, search, statusFilter]);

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
        <div>
          <h2 className="font-display text-2xl font-bold">Installments</h2>
          <p className="text-sm text-muted-foreground">Track payment plans, schedules, and outstanding balances.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Active Plans" value={summary.active} icon={<Wallet className="w-5 h-5" />} />
          <StatCard label="Outstanding" value={formatCurrency(summary.outstanding, cur)} icon={<TrendingUp className="w-5 h-5" />} variant="warning" />
          <StatCard label="Overdue Payments" value={summary.overdue} icon={<AlertTriangle className="w-5 h-5" />} variant={summary.overdue > 0 ? "destructive" : "default"} />
          <StatCard label="Total Plans" value={rows.length} icon={<CalendarClock className="w-5 h-5" />} />
        </div>

        <Card className="p-4">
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
          <Card className="p-12 text-center text-muted-foreground">
            <Wallet className="w-12 h-12 mx-auto mb-3 opacity-50" />
            No installment plans yet. Create one by recording a sale with payment method "Installment".
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Plan</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Car</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Next Due</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.plan.id} className="cursor-pointer" onClick={() => navigate(`/admin/installments/${r.plan.id}`)}>
                    <TableCell className="font-mono text-xs">{r.plan.code}</TableCell>
                    <TableCell>{r.plan.customers?.full_name ?? "—"}</TableCell>
                    <TableCell>{r.plan.cars ? `${r.plan.cars.year} ${r.plan.cars.make} ${r.plan.cars.model}` : "—"}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(r.plan.total_price, cur)}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(r.paid, cur)}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{formatCurrency(r.remaining, cur)}</TableCell>
                    <TableCell className="text-sm">{r.next_due ? formatDate(r.next_due) : <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <Button size="icon" variant="ghost" onClick={() => navigate(`/admin/installments/${r.plan.id}`)}>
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
    active: "bg-blue-500/15 text-blue-600 border-blue-500/30",
    completed: "bg-green-500/15 text-green-600 border-green-500/30",
    overdue: "bg-red-500/15 text-red-600 border-red-500/30",
    defaulted: "bg-red-700/20 text-red-700 border-red-700/40",
  };
  return <Badge variant="outline" className={`capitalize ${map[status]}`}>{status}</Badge>;
}
