import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Pencil, Trash2, TrendingUp, TrendingDown, Wallet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";

type Period = "monthly" | "yearly";
interface Cat { id: string; name: string; group_name: string }
interface Budget {
  id: string; category_id: string | null; period: Period;
  period_start: string; amount: number; notes: string | null;
  business_expense_categories?: { name: string; group_name: string } | null;
}

function periodStart(d: Date, p: Period) {
  return p === "monthly"
    ? new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10)
    : new Date(d.getFullYear(), 0, 1).toISOString().slice(0, 10);
}
function periodEnd(start: string, p: Period) {
  const d = new Date(start);
  return p === "monthly"
    ? new Date(d.getFullYear(), d.getMonth() + 1, 0).toISOString().slice(0, 10)
    : new Date(d.getFullYear(), 11, 31).toISOString().slice(0, 10);
}
function periodLabel(start: string, p: Period) {
  const d = new Date(start);
  return p === "monthly"
    ? d.toLocaleString(undefined, { month: "long", year: "numeric" })
    : `${d.getFullYear()}`;
}

export default function Budgets() {
  const { isAdmin, canManage, user } = useAuth();
  const { currentBranch } = useBranch();
  const [period, setPeriod] = useState<Period>("monthly");
  const [start, setStart] = useState(() => periodStart(new Date(), "monthly"));
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [spent, setSpent] = useState<Record<string, number>>({}); // by category_id
  const [income, setIncome] = useState(0);
  const [cats, setCats] = useState<Cat[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [form, setForm] = useState({ category_id: "", amount: "", notes: "" });

  useEffect(() => { setStart(periodStart(new Date(start), period)); }, [period]);
  useEffect(() => { load(); }, [currentBranch?.id, period, start]);

  async function load() {
    const end = periodEnd(start, period);
    const [b, e, s, c] = await Promise.all([
      supabase.from("budgets").select("*, business_expense_categories(name, group_name)")
        .eq("period", period).eq("period_start", start),
      supabase.from("business_expenses").select("amount, category_id").gte("expense_date", start).lte("expense_date", end),
      supabase.from("sales").select("final_price, selling_price, discount").gte("sale_date", start).lte("sale_date", end),
      supabase.from("business_expense_categories").select("*").order("group_name").order("name"),
    ]);
    setBudgets((b.data as any) ?? []);
    const map: Record<string, number> = {};
    for (const r of (e.data as any[]) ?? []) {
      const k = r.category_id ?? "_none";
      map[k] = (map[k] ?? 0) + Number(r.amount ?? 0);
    }
    setSpent(map);
    const inc = ((s.data as any[]) ?? []).reduce((acc, r) => acc + Number(r.final_price ?? (Number(r.selling_price ?? 0) - Number(r.discount ?? 0))), 0);
    setIncome(inc);
    setCats((c.data as any) ?? []);
  }

  function openNew() {
    setEditing(null);
    setForm({ category_id: "", amount: "", notes: "" });
    setOpen(true);
  }
  function openEdit(b: Budget) {
    setEditing(b);
    setForm({ category_id: b.category_id ?? "", amount: String(b.amount), notes: b.notes ?? "" });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.category_id) return toast.error("Choose a category");
    if (!form.amount || isNaN(Number(form.amount))) return toast.error("Enter a valid amount");
    setSaving(true);
    const payload = {
      branch_id: currentBranch?.id ?? null,
      category_id: form.category_id,
      period,
      period_start: start,
      amount: Number(form.amount),
      notes: form.notes || null,
      created_by: user?.id ?? null,
    };
    const res = editing
      ? await supabase.from("budgets").update(payload).eq("id", editing.id)
      : await supabase.from("budgets").insert(payload);
    setSaving(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(editing ? "Budget updated" : "Budget created");
    setOpen(false);
    load();
  }

  async function remove(b: Budget) {
    if (!confirm("Delete this budget?")) return;
    const { error } = await supabase.from("budgets").delete().eq("id", b.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    load();
  }

  function changePeriod(dir: -1 | 1) {
    const d = new Date(start);
    if (period === "monthly") d.setMonth(d.getMonth() + dir);
    else d.setFullYear(d.getFullYear() + dir);
    setStart(periodStart(d, period));
  }

  const currency = currentBranch?.currency ?? "USD";

  const totals = useMemo(() => {
    let totalBudget = 0, totalSpent = 0;
    for (const b of budgets) {
      totalBudget += Number(b.amount);
      totalSpent += spent[b.category_id ?? "_none"] ?? 0;
    }
    return { totalBudget, totalSpent };
  }, [budgets, spent]);

  const profit = income - totals.totalSpent;

  return (
    <AppLayout title="Budgeting">
      <div className="space-y-6 max-w-7xl">
        {/* Period controls */}
        <Card className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
              <TabsList>
                <TabsTrigger value="monthly">Monthly</TabsTrigger>
                <TabsTrigger value="yearly">Yearly</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => changePeriod(-1)}>‹</Button>
            <div className="font-medium min-w-[140px] text-center">{periodLabel(start, period)}</div>
            <Button variant="outline" size="sm" onClick={() => changePeriod(1)}>›</Button>
            <Button variant="outline" size="sm" onClick={() => setStart(periodStart(new Date(), period))}>Today</Button>
            {canManage && (
              <Button variant="premium" onClick={openNew}><Plus className="w-4 h-4" /> Set budget</Button>
            )}
          </div>
        </Card>

        {/* P&L overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Total Income</p>
              <TrendingUp className="w-4 h-4 text-success" />
            </div>
            <p className="tracking-tight text-2xl font-bold text-success">{formatCurrency(income, currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">Car sales for period</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Total Spent</p>
              <TrendingDown className="w-4 h-4 text-destructive" />
            </div>
            <p className="tracking-tight text-2xl font-bold text-destructive">{formatCurrency(totals.totalSpent, currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">Business expenses</p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">Total Budget</p>
              <Wallet className="w-4 h-4 text-primary" />
            </div>
            <p className="tracking-tight text-2xl font-bold">{formatCurrency(totals.totalBudget, currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">{budgets.length} categories</p>
          </Card>
          <Card className={`p-4 ${profit >= 0 ? "border-success/40 bg-success/5" : "border-destructive/40 bg-destructive/5"}`}>
            <p className="text-xs text-muted-foreground">Net Profit / Loss</p>
            <p className={`tracking-tight text-2xl font-bold ${profit >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(profit, currency)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{profit >= 0 ? "Income − Expenses" : "Operating at a loss"}</p>
          </Card>
        </div>

        {/* Budget breakdown */}
        <Card className="p-4">
          <h3 className="font-semibold mb-4">Budget vs. Actual</h3>
          {budgets.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Wallet className="w-10 h-10 mx-auto mb-2 opacity-40" />
              <p>No budgets set for this {period === "monthly" ? "month" : "year"}.</p>
              {canManage && (
                <Button variant="premium" className="mt-3" onClick={openNew}>
                  <Plus className="w-4 h-4" /> Set first budget
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {budgets.map((b) => {
                const used = spent[b.category_id ?? "_none"] ?? 0;
                const pct = b.amount > 0 ? Math.min(200, (used / Number(b.amount)) * 100) : 0;
                const remaining = Number(b.amount) - used;
                let statusLabel = "On track";
                let statusClass = "bg-success text-success-foreground";
                let barClass = "[&>div]:bg-success";
                if (pct >= 100) { statusLabel = "Over budget"; statusClass = "bg-destructive text-destructive-foreground"; barClass = "[&>div]:bg-destructive"; }
                else if (pct >= 80) { statusLabel = "Near limit"; statusClass = "bg-warning text-warning-foreground"; barClass = "[&>div]:bg-warning"; }
                return (
                  <div key={b.id} className="space-y-2 p-3 rounded-md border">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{b.business_expense_categories?.name ?? "Uncategorized"}</span>
                          <Badge variant="outline" className="text-[10px]">{b.business_expense_categories?.group_name}</Badge>
                          <Badge className={`text-[10px] ${statusClass}`}>{statusLabel}</Badge>
                        </div>
                        {b.notes && <p className="text-xs text-muted-foreground mt-0.5">{b.notes}</p>}
                      </div>
                      <div className="flex gap-1">
                        {canManage && <Button size="icon" variant="ghost" onClick={() => openEdit(b)}><Pencil className="w-4 h-4" /></Button>}
                        {isAdmin && <Button size="icon" variant="ghost" onClick={() => remove(b)}><Trash2 className="w-4 h-4 text-destructive" /></Button>}
                      </div>
                    </div>
                    <Progress value={Math.min(100, pct)} className={barClass} />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Spent: <strong className="text-foreground">{formatCurrency(used, currency)}</strong></span>
                      <span>Budget: <strong className="text-foreground">{formatCurrency(b.amount, currency)}</strong></span>
                      <span className={remaining < 0 ? "text-destructive font-medium" : ""}>
                        {remaining < 0 ? "Over by " : "Remaining: "}
                        <strong>{formatCurrency(Math.abs(remaining), currency)}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit budget" : "Set budget"}</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Category *</Label>
              <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                <SelectTrigger><SelectValue placeholder="Choose category…" /></SelectTrigger>
                <SelectContent>
                  {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.group_name} · {c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Period</Label>
              <div className="text-sm rounded-md border px-3 py-2 bg-secondary/30">
                {period === "monthly" ? "Monthly" : "Yearly"} — {periodLabel(start, period)}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Amount *</Label>
              <Input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
