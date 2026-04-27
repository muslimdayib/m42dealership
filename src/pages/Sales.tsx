import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, DollarSign } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";

export default function Sales() {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const [sales, setSales] = useState<any[]>([]);
  const [cars, setCars] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    car_id: "", customer_id: "", selling_price: "", discount: "0",
    payment_method: "cash" as "cash" | "transfer" | "installment",
    sale_date: new Date().toISOString().slice(0, 10), notes: "",
  });

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const [s, c, cu] = await Promise.all([
      supabase.from("sales").select("*, cars(make, model, year, purchase_price), customers(full_name)").eq("branch_id", currentBranch.id).order("sale_date", { ascending: false }),
      supabase.from("cars").select("id, make, model, year, selling_price, purchase_price").eq("branch_id", currentBranch.id).neq("status", "sold").order("created_at", { ascending: false }),
      supabase.from("customers").select("id, full_name").order("full_name"),
    ]);
    setSales(s.data ?? []);
    setCars(c.data ?? []);
    setCustomers(cu.data ?? []);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBranch || !form.car_id || !form.selling_price) return toast.error("Car and selling price are required");
    const { error } = await supabase.from("sales").insert({
      branch_id: currentBranch.id,
      car_id: form.car_id,
      customer_id: form.customer_id || null,
      selling_price: Number(form.selling_price),
      discount: Number(form.discount || 0),
      payment_method: form.payment_method,
      sale_date: form.sale_date,
      notes: form.notes.trim() || null,
      created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("🎉 Sale recorded — car marked as sold");
    setOpen(false);
    setForm({ car_id: "", customer_id: "", selling_price: "", discount: "0", payment_method: "cash", sale_date: new Date().toISOString().slice(0, 10), notes: "" });
    load();
  }

  const totalRevenue = sales.reduce((s, x) => s + Number(x.final_price ?? 0), 0);

  return (
    <AppLayout title="Sales">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-muted-foreground">Total revenue</p>
            <p className="font-display text-3xl font-bold text-success">{formatCurrency(totalRevenue, currentBranch?.currency)}</p>
          </div>
          <Button variant="premium" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> Record Sale</Button>
        </div>

        {sales.length === 0 ? (
          <Card className="p-12 text-center">
            <DollarSign className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No sales recorded for this branch yet.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3">Date</th>
                  <th className="text-left p-3">Vehicle</th>
                  <th className="text-left p-3">Customer</th>
                  <th className="text-left p-3">Method</th>
                  <th className="text-right p-3">Price</th>
                  <th className="text-right p-3">Profit*</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sales.map((s) => {
                  const profit = Number(s.final_price ?? 0) - Number(s.cars?.purchase_price ?? 0);
                  return (
                    <tr key={s.id} className="hover:bg-secondary/30">
                      <td className="p-3 text-sm">{formatDate(s.sale_date)}</td>
                      <td className="p-3 font-medium">{s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model}` : "—"}</td>
                      <td className="p-3 text-sm">{s.customers?.full_name ?? "Walk-in"}</td>
                      <td className="p-3"><Badge variant="secondary" className="capitalize">{s.payment_method}</Badge></td>
                      <td className="p-3 text-right font-mono font-semibold">{formatCurrency(s.final_price, currentBranch?.currency)}</td>
                      <td className={`p-3 text-right font-mono ${profit >= 0 ? "text-success" : "text-destructive"}`}>{formatCurrency(profit, currentBranch?.currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="text-xs text-muted-foreground p-3 border-t border-border">* Profit = Final price − purchase price (excludes per-car expenses)</p>
          </Card>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Record New Sale</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Vehicle *</Label>
              <Select value={form.car_id} onValueChange={(v) => {
                const car = cars.find((c) => c.id === v);
                setForm({ ...form, car_id: v, selling_price: car?.selling_price?.toString() ?? form.selling_price });
              }}>
                <SelectTrigger><SelectValue placeholder="Choose available car" /></SelectTrigger>
                <SelectContent>
                  {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.year} {c.make} {c.model}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Customer</Label>
              <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v })}>
                <SelectTrigger><SelectValue placeholder="Walk-in / not specified" /></SelectTrigger>
                <SelectContent>
                  {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5"><Label>Selling Price *</Label><Input type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} required /></div>
              <div className="space-y-1.5"><Label>Discount</Label><Input type="number" step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Payment</Label>
                <Select value={form.payment_method} onValueChange={(v: any) => setForm({ ...form, payment_method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="transfer">Transfer</SelectItem>
                    <SelectItem value="installment">Installment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5"><Label>Sale Date</Label><Input type="date" value={form.sale_date} onChange={(e) => setForm({ ...form, sale_date: e.target.value })} /></div>
            </div>
            <DialogFooter><Button type="submit" variant="premium">Record Sale</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
