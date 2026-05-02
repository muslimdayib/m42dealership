import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { ArrowLeft, DollarSign, AlertTriangle } from "lucide-react";
import { RecordPaymentDialog } from "@/components/RecordPaymentDialog";
import { toast } from "sonner";

export default function InstallmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const cur = currentBranch?.currency;
  const [plan, setPlan] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [target, setTarget] = useState<any | null>(null);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    const { data: p } = await supabase
      .from("installment_plans")
      .select("*, customers(id, full_name, code, phone, email), cars(id, code, make, model, year, vin)")
      .eq("id", id!).maybeSingle();
    setPlan(p);
    const { data: pays } = await supabase
      .from("installment_payments").select("*").eq("plan_id", id!).order("payment_number");
    // auto-mark late
    const today = new Date().toISOString().slice(0, 10);
    const updates = (pays ?? []).filter((x) => x.status === "pending" && x.due_date < today);
    if (updates.length) {
      await supabase.from("installment_payments").update({ status: "late" }).in("id", updates.map((u) => u.id));
      const { data: pays2 } = await supabase.from("installment_payments").select("*").eq("plan_id", id!).order("payment_number");
      setPayments(pays2 ?? []);
    } else {
      setPayments(pays ?? []);
    }
  }

  const totals = useMemo(() => {
    const paid = payments.reduce((s, p) => s + Number(p.amount_paid ?? 0), 0) + Number(plan?.down_payment ?? 0);
    const remaining = Math.max(0, Number(plan?.total_price ?? 0) - paid);
    const upcoming = payments.find((p) => p.status !== "paid");
    const today = new Date().toISOString().slice(0, 10);
    const overdueDays = upcoming && upcoming.due_date < today
      ? Math.floor((new Date(today).getTime() - new Date(upcoming.due_date).getTime()) / 86400000) : 0;
    return { paid, remaining, upcoming, overdueDays };
  }, [payments, plan]);

  async function payFull() {
    if (!plan || totals.remaining <= 0) return;
    const unpaid = payments.filter((p) => p.status !== "paid");
    for (const p of unpaid) {
      const remain = Number(p.amount_due) - Number(p.amount_paid ?? 0);
      await supabase.from("installment_payments").update({
        amount_paid: Number(p.amount_due), paid_date: new Date().toISOString().slice(0, 10), status: "paid",
      }).eq("id", p.id);
      await supabase.from("invoices").insert({
        type: "installment", branch_id: plan.branch_id, sale_id: plan.sale_id, installment_plan_id: plan.id,
        installment_payment_id: p.id, customer_id: plan.customer_id, car_id: plan.car_id,
        amount: remain, amount_paid: remain, balance: 0, currency: cur ?? "USD", status: "paid",
        due_date: new Date().toISOString().slice(0, 10),
        snapshot: { payment_number: p.payment_number, plan_code: plan.code, early_settlement: true },
      });
    }
    toast.success("Plan settled in full");
    load();
  }

  if (!plan) return <AppLayout title="Installment"><div className="p-8">Loading…</div></AppLayout>;

  return (
    <AppLayout title={plan.code}>
      <div className="space-y-6 max-w-6xl">
        <div className="flex items-center gap-3">
          <Button size="icon" variant="ghost" onClick={() => navigate("/admin/installments")}><ArrowLeft className="w-4 h-4" /></Button>
          <div>
            <h2 className="font-display text-2xl font-bold">{plan.code}</h2>
            <p className="text-sm text-muted-foreground">
              {plan.customers?.full_name ?? "—"} · {plan.cars ? `${plan.cars.year} ${plan.cars.make} ${plan.cars.model}` : "—"}
            </p>
          </div>
        </div>

        {totals.overdueDays > 0 && (
          <Card className="p-4 border-destructive/40 bg-destructive/5 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            <div className="text-sm"><strong>{totals.overdueDays} days overdue</strong> — Payment #{totals.upcoming?.payment_number} of {formatCurrency(totals.upcoming?.amount_due, cur)}</div>
          </Card>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4"><div className="text-xs text-muted-foreground">Total Price</div><div className="text-xl font-bold font-mono">{formatCurrency(plan.total_price, cur)}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Down Payment</div><div className="text-xl font-bold font-mono">{formatCurrency(plan.down_payment, cur)}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Total Paid</div><div className="text-xl font-bold font-mono text-success">{formatCurrency(totals.paid, cur)}</div></Card>
          <Card className="p-4"><div className="text-xs text-muted-foreground">Remaining</div><div className="text-xl font-bold font-mono">{formatCurrency(totals.remaining, cur)}</div></Card>
        </div>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <div className="text-sm text-muted-foreground">Next Payment</div>
            <div className="font-semibold">
              {totals.upcoming
                ? `#${totals.upcoming.payment_number} · ${formatCurrency(totals.upcoming.amount_due, cur)} · due ${formatDate(totals.upcoming.due_date)}`
                : "All paid"}
            </div>
          </div>
          {totals.remaining > 0 && (
            <Button variant="outline" onClick={payFull}>Settle in full</Button>
          )}
        </Card>

        <Card className="overflow-hidden">
          <div className="p-4 border-b"><h3 className="font-semibold">Payment Schedule</h3></div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Due</TableHead>
                <TableHead className="text-right">Paid</TableHead>
                <TableHead>Paid On</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono">{p.payment_number}</TableCell>
                  <TableCell>{formatDate(p.due_date)}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(p.amount_due, cur)}</TableCell>
                  <TableCell className="text-right font-mono">{formatCurrency(p.amount_paid, cur)}</TableCell>
                  <TableCell>{p.paid_date ? formatDate(p.paid_date) : "—"}</TableCell>
                  <TableCell className="capitalize">{p.payment_method ?? "—"}</TableCell>
                  <TableCell><PayStatus status={p.status} /></TableCell>
                  <TableCell>
                    {p.status !== "paid" && (
                      <Button size="sm" variant="outline" onClick={() => setTarget(p)}>
                        <DollarSign className="w-3 h-3" /> Record
                      </Button>
                    )}
                    {p.proof_url && <a href={p.proof_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline ml-2">Proof</a>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>

      <RecordPaymentDialog
        open={!!target} onOpenChange={(o) => !o && setTarget(null)}
        payment={target} plan={plan} currency={cur} onRecorded={load}
      />
    </AppLayout>
  );
}

function PayStatus({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: "bg-muted text-muted-foreground",
    paid: "bg-green-500/15 text-green-600 border-green-500/30",
    late: "bg-red-500/15 text-red-600 border-red-500/30",
    partial: "bg-yellow-500/15 text-yellow-700 border-yellow-500/30",
  };
  return <Badge variant="outline" className={`capitalize ${map[status] ?? ""}`}>{status}</Badge>;
}
