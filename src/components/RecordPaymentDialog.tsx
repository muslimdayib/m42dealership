import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency } from "@/lib/format";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  payment: any | null;
  plan: any | null;
  currency?: string;
  onRecorded?: () => void;
}

export function RecordPaymentDialog({ open, onOpenChange, payment, plan, currency = "USD", onRecorded }: Props) {
  const { user } = useAuth();
  const remaining = payment ? Math.max(0, Number(payment.amount_due) - Number(payment.amount_paid ?? 0)) : 0;
  const [amount, setAmount] = useState(remaining.toString());
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<"cash" | "transfer">("cash");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!payment || !plan) return;
    setSaving(true);
    let proof_url: string | null = null;
    let proof_path: string | null = null;
    if (file) {
      const path = `${plan.id}/${payment.id}/${Date.now()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("installment-proofs").upload(path, file);
      if (upErr) { setSaving(false); return toast.error(upErr.message); }
      proof_path = path;
      const { data } = await supabase.storage.from("installment-proofs").createSignedUrl(path, 60 * 60 * 24 * 365);
      proof_url = data?.signedUrl ?? null;
    }
    const newPaid = Number(payment.amount_paid ?? 0) + Number(amount);
    const status = newPaid >= Number(payment.amount_due) ? "paid" : "partial";
    const { error } = await supabase.from("installment_payments").update({
      amount_paid: newPaid,
      paid_date: date,
      payment_method: method,
      notes: notes || null,
      proof_url,
      proof_path,
      status,
    }).eq("id", payment.id);
    if (error) { setSaving(false); return toast.error(error.message); }

    // Create installment payment invoice
    await supabase.from("invoices").insert({
      type: "installment",
      branch_id: plan.branch_id,
      sale_id: plan.sale_id,
      installment_plan_id: plan.id,
      installment_payment_id: payment.id,
      customer_id: plan.customer_id,
      car_id: plan.car_id,
      amount: Number(amount),
      amount_paid: Number(amount),
      balance: 0,
      currency,
      status: "paid",
      due_date: date,
      created_by: user?.id ?? null,
      snapshot: {
        payment_number: payment.payment_number,
        plan_code: plan.code,
        method,
        notes,
      },
    });

    // Sync the original sale invoice balance
    if (plan.sale_id) {
      await updateSaleInvoiceBalance(plan.sale_id, Number(amount));
    }

    toast.success("Payment recorded");
    setSaving(false);
    onOpenChange(false);
    onRecorded?.();
  }

  // Update the original sale invoice balance when an installment payment is made
  async function updateSaleInvoiceBalance(saleId: string, paymentAmount: number) {
    const { data: saleInvoice } = await supabase
      .from("invoices")
      .select("id, amount, amount_paid")
      .eq("sale_id", saleId)
      .eq("type", "sale")
      .maybeSingle();
    if (saleInvoice) {
      const newPaid = Number(saleInvoice.amount_paid ?? 0) + paymentAmount;
      const newBalance = Math.max(0, Number(saleInvoice.amount) - newPaid);
      await supabase.from("invoices").update({
        amount_paid: newPaid,
        balance: newBalance,
        status: newBalance <= 0 ? "paid" : "partial",
      }).eq("id", saleInvoice.id);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment #{payment?.payment_number}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="text-sm text-muted-foreground">
            Amount due: <span className="font-mono font-semibold text-foreground">{formatCurrency(remaining, currency)}</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Amount Received</Label><Input type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Payment Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="space-y-1.5">
              <Label>Method</Label>
              <Select value={method} onValueChange={(v: any) => setMethod(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="transfer">Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label>Proof (image)</Label><Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
          </div>
          <div className="space-y-1.5"><Label>Notes</Label><Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="premium" onClick={save} disabled={saving}>Record Payment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
