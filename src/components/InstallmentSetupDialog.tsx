import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";

type Frequency = "weekly" | "biweekly" | "monthly";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  sale: any | null; // sale row with cars + customers
  currency?: string;
  onCreated?: () => void;
}

function addInterval(d: Date, freq: Frequency, n: number) {
  const x = new Date(d);
  if (freq === "weekly") x.setDate(x.getDate() + 7 * n);
  else if (freq === "biweekly") x.setDate(x.getDate() + 14 * n);
  else x.setMonth(x.getMonth() + n);
  return x;
}

export function InstallmentSetupDialog({ open, onOpenChange, sale, currency = "USD", onCreated }: Props) {
  const { user } = useAuth();
  const total = Number(sale?.final_price ?? sale?.selling_price ?? 0);
  const [down, setDown] = useState("0");
  const [num, setNum] = useState("6");
  const [freq, setFreq] = useState<Frequency>("monthly");
  const [first, setFirst] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDown("0");
      setNum("6");
      setFreq("monthly");
      setFirst(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
    }
  }, [open]);

  const financed = Math.max(0, total - Number(down || 0));
  const n = Math.max(1, parseInt(num || "1"));
  const perPayment = financed / n;

  const schedule = useMemo(() => {
    const arr: { number: number; due_date: string; amount_due: number }[] = [];
    const start = new Date(first + "T00:00:00");
    let remaining = financed;
    for (let i = 0; i < n; i++) {
      const d = i === 0 ? start : addInterval(start, freq, i);
      const amount = i === n - 1 ? remaining : Math.round(perPayment * 100) / 100;
      remaining = Math.round((remaining - amount) * 100) / 100;
      arr.push({ number: i + 1, due_date: d.toISOString().slice(0, 10), amount_due: amount });
    }
    return arr;
  }, [financed, n, freq, first]);

  async function save() {
    if (!sale) return;
    setSaving(true);
    const { data: plan, error } = await supabase
      .from("installment_plans")
      .insert({
        sale_id: sale.id,
        customer_id: sale.customer_id ?? null,
        car_id: sale.car_id,
        branch_id: sale.branch_id,
        total_price: total,
        down_payment: Number(down || 0),
        financed_amount: financed,
        num_installments: n,
        frequency: freq,
        first_due_date: first,
        created_by: user?.id ?? null,
      })
      .select()
      .single();
    if (error) { setSaving(false); return toast.error(error.message); }

    const rows = schedule.map((s) => ({ plan_id: plan.id, payment_number: s.number, due_date: s.due_date, amount_due: s.amount_due }));
    const { error: e2 } = await supabase.from("installment_payments").insert(rows);
    if (e2) { setSaving(false); return toast.error(e2.message); }

    toast.success(`Installment plan ${plan.code} created`);
    setSaving(false);
    onOpenChange(false);
    onCreated?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Set up Installment Plan</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Total Price</Label><Input disabled value={formatCurrency(total, currency)} /></div>
            <div className="space-y-1.5"><Label>Down Payment</Label><Input type="number" value={down} onChange={(e) => setDown(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Financed Amount</Label><Input disabled value={formatCurrency(financed, currency)} className="font-semibold" /></div>
            <div className="space-y-1.5"><Label># of Installments</Label><Input type="number" min="1" value={num} onChange={(e) => setNum(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label>Frequency</Label>
              <Select value={freq} onValueChange={(v: any) => setFreq(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="biweekly">Bi-weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>First Due Date</Label><Input type="date" value={first} onChange={(e) => setFirst(e.target.value)} /></div>
          </div>

          <div className="border rounded-md max-h-64 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 sticky top-0">
                <tr><th className="text-left p-2">#</th><th className="text-left p-2">Due</th><th className="text-right p-2">Amount</th></tr>
              </thead>
              <tbody>
                {schedule.map((s) => (
                  <tr key={s.number} className="border-t">
                    <td className="p-2">{s.number}</td>
                    <td className="p-2">{formatDate(s.due_date)}</td>
                    <td className="p-2 text-right font-mono">{formatCurrency(s.amount_due, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Skip</Button>
          <Button variant="premium" onClick={save} disabled={saving}>Create Plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
