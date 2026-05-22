import { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, DollarSign, Eye, Pencil, Trash2, Search, TrendingUp, TrendingDown, Receipt, FileText } from "lucide-react";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { InstallmentSetupDialog } from "@/components/InstallmentSetupDialog";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";
import { StatCard } from "@/components/StatCard";
import { isVehicleSold } from "@/lib/vehicle-status";

type FormState = {
  car_id: string;
  customer_id: string;
  selling_price: string;
  discount: string;
  payment_method: "cash" | "transfer" | "installment";
  sale_date: string;
  notes: string;
};

const emptyForm: FormState = {
  car_id: "", customer_id: "", selling_price: "", discount: "0",
  payment_method: "cash", sale_date: new Date().toISOString().slice(0, 10), notes: "",
};

export default function Sales() {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const navigate = useNavigate();
  const [sales, setSales] = useState<any[]>([]);
  const [cars, setCars] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [expensesByCar, setExpensesByCar] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [toDelete, setToDelete] = useState<any | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  const [receiptSaleId, setReceiptSaleId] = useState<string | null>(null);
  const [receiptBySale, setReceiptBySale] = useState<Record<string, string>>({});
  const [installmentSale, setInstallmentSale] = useState<any | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);

  // filters
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState<string>("all");
  const [profitFilter, setProfitFilter] = useState<string>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const isFormOpen = useRef(false);
  useEffect(() => {
    isFormOpen.current = open || !!toDelete || !!receiptSaleId || !!installmentSale;
  }, [open, toDelete, receiptSaleId, installmentSale]);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id, showCancelled]);

  // Realtime: auto-reload when sales change
  useEffect(() => {
    if (!currentBranch) return;
    const channel = supabase
      .channel("sales-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "sales" }, () => {
        if (!isFormOpen.current) {
          load();
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentBranch?.id, showCancelled]);

  async function load() {
    if (!currentBranch) return;
    const [s, c, cu] = await Promise.all([
      supabase
        .from("sales")
        .select("*, cars(id, code, make, model, year, purchase_price), customers(id, full_name, code)")
        .eq("branch_id", currentBranch.id)
        .eq("status", showCancelled ? "cancelled" : "active")
        .order("sale_date", { ascending: false }),
      supabase
        .from("cars")
        .select("id, code, make, model, year, selling_price, purchase_price, status")
        .eq("branch_id", currentBranch.id)
        .order("created_at", { ascending: false }),
      supabase.from("customers").select("id, code, full_name").is("deleted_at", null).order("full_name"),
    ]);
    const salesData = s.data ?? [];
    setSales(salesData);
    setCars((c.data ?? []).filter((car: any) => !isVehicleSold(car.status)));
    setCustomers(cu.data ?? []);

    const saleIds = salesData.map((x: any) => x.id);
    const carIds = Array.from(new Set(salesData.map((x: any) => x.car_id).filter(Boolean)));
    const [exRes, recRes] = await Promise.all([
      carIds.length
        ? supabase.from("car_expenses").select("car_id, amount").in("car_id", carIds)
        : Promise.resolve({ data: [] as any[] }),
      saleIds.length
        ? supabase.from("receipts").select("sale_id, code").in("sale_id", saleIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);
    const map: Record<string, number> = {};
    (exRes.data ?? []).forEach((row: any) => {
      map[row.car_id] = (map[row.car_id] ?? 0) + Number(row.amount ?? 0);
    });
    setExpensesByCar(map);
    const recMap: Record<string, string> = {};
    (recRes.data ?? []).forEach((r: any) => { recMap[r.sale_id] = r.code; });
    setReceiptBySale(recMap);
  }

  function profitOf(sale: any) {
    const purchase = Number(sale.cars?.purchase_price ?? 0);
    const exp = expensesByCar[sale.car_id] ?? 0;
    const final = Number(sale.final_price ?? sale.selling_price ?? 0);
    return final - purchase - exp;
  }

  const filtered = useMemo(() => {
    return sales.filter((s) => {
      if (methodFilter !== "all" && s.payment_method !== methodFilter) return false;
      if (fromDate && s.sale_date < fromDate) return false;
      if (toDate && s.sale_date > toDate) return false;
      if (profitFilter !== "all") {
        const p = profitOf(s);
        if (profitFilter === "profit" && p < 0) return false;
        if (profitFilter === "loss" && p >= 0) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const car = s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model} ${s.cars.code ?? ""}`.toLowerCase() : "";
        const cust = (s.customers?.full_name ?? "").toLowerCase();
        const code = (s.code ?? "").toLowerCase();
        if (!car.includes(q) && !cust.includes(q) && !code.includes(q)) return false;
      }
      return true;
    });
  }, [sales, search, methodFilter, profitFilter, fromDate, toDate, expensesByCar]);

  const summary = useMemo(() => {
    let revenue = 0, profit = 0, loss = 0;
    for (const s of sales) {
      revenue += Number(s.final_price ?? s.selling_price ?? 0);
      const p = profitOf(s);
      if (p >= 0) profit += p; else loss += -p;
    }
    return { count: sales.length, revenue, profit, loss };
  }, [sales, expensesByCar]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(sale: any) {
    setEditing(sale);
    setForm({
      car_id: sale.car_id,
      customer_id: sale.customer_id ?? "",
      selling_price: String(sale.selling_price ?? ""),
      discount: String(sale.discount ?? "0"),
      payment_method: sale.payment_method,
      sale_date: sale.sale_date,
      notes: sale.notes ?? "",
    });
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBranch) return;
    if (!form.car_id || !form.selling_price) return toast.error("Car and selling price are required");

    if (form.payment_method === "installment" && !form.customer_id) {
      return toast.error(
        "Installment sales require a registered customer. " +
        "Please select or create a customer first."
      );
    }

    if (editing) {
      const { error } = await supabase.from("sales").update({
        selling_price: Number(form.selling_price),
        discount: Number(form.discount || 0),
        payment_method: form.payment_method,
        sale_date: form.sale_date,
        notes: form.notes.trim() || null,
        customer_id: form.customer_id || null,
      } as any).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Sale updated");
    } else {
      const sellingPrice = Number(form.selling_price);
      const discount = Number(form.discount || 0);
      const finalPrice = Math.max(0, sellingPrice - discount);
      const { data: created, error } = await supabase.from("sales").insert({
        branch_id: currentBranch.id,
        car_id: form.car_id,
        customer_id: form.customer_id || null,
        selling_price: sellingPrice,
        discount,
        payment_method: form.payment_method,
        sale_date: form.sale_date,
        notes: form.notes.trim() || null,
        created_by: user?.id ?? null,
      }).select("*, cars(*), customers(*)").single();
      if (error) return toast.error(error.message);
      toast.success("🎉 Sale recorded — car marked as sold", {
        action: {
          label: "View Invoice",
          onClick: () => navigate("/admin/invoices"),
        },
      });

      // Auto-create Sale Invoice
      await supabase.from("invoices").insert({
        type: "sale",
        branch_id: currentBranch.id,
        sale_id: created.id,
        customer_id: created.customer_id,
        car_id: created.car_id,
        amount: finalPrice,
        amount_paid: form.payment_method === "installment" ? 0 : finalPrice,
        balance: form.payment_method === "installment" ? finalPrice : 0,
        currency: currentBranch.currency,
        status: form.payment_method === "installment" ? "unpaid" : "paid",
        due_date: form.sale_date,
        issued_at: new Date().toISOString(),
        created_by: user?.id ?? null,
        snapshot: {
          selling_price: sellingPrice, discount, final_price: finalPrice,
          payment_method: form.payment_method, sale_date: form.sale_date, notes: form.notes,
        },
      });

      // After creating the sale invoice, also create a receipt
      const { data: carData } = await supabase
        .from("cars")
        .select("make, model, year, vin, color, mileage, condition, title_type, code")
        .eq("id", form.car_id)
        .single();

      const { data: customerData } = form.customer_id ? await supabase
        .from("customers")
        .select("full_name, phone, email, address, code, national_id")
        .eq("id", form.customer_id)
        .single() : { data: null };

      await supabase.from("receipts").insert({
        sale_id: created.id,
        branch_id: currentBranch.id,
        amount: finalPrice,
        amount_paid: form.payment_method === "installment" ? 0 : finalPrice,
        balance_remaining: form.payment_method === "installment" ? finalPrice : 0,
        currency: currentBranch.currency ?? "USD",
        issued_at: new Date().toISOString(),
        created_by: user?.id ?? null,
        snapshot: {
          sale_code: created.code,
          sale_date: form.sale_date,
          selling_price: sellingPrice,
          discount,
          final_price: finalPrice,
          payment_method: form.payment_method,
          notes: form.notes,
          car: carData ?? {},
          customer: customerData ?? {},
        },
      });

      // If installment, open setup dialog
      if (form.payment_method === "installment") {
        setInstallmentSale({ ...created, final_price: finalPrice, branch_id: currentBranch.id });
      }
    }

    setOpen(false);
    setEditing(null);
    setForm(emptyForm);
    load();
  }

  async function confirmDelete() {
    if (!toDelete) return;
    if (!cancelReason.trim()) return toast.error("Cancellation reason is required");
    const { error } = await supabase.from("sales").update({
      status: "cancelled",
      cancellation_reason: cancelReason.trim(),
      cancelled_at: new Date().toISOString(),
      cancelled_by: user?.id ?? null,
    } as any).eq("id", toDelete.id);
    if (error) return toast.error(error.message);

    // Safety backup: revert car status to available (DB trigger also does this)
    if (toDelete.car_id) {
      await supabase
        .from("cars")
        .update({ status: "available" })
        .eq("id", toDelete.car_id);
    }

    toast.success("Sale cancelled — car returned, invoice voided");
    setToDelete(null);
    setCancelReason("");
    await load(); // Refresh all stats including summary cards
  }

  const selectedCar = cars.find((c) => c.id === form.car_id) ?? (editing ? { ...editing.cars } : null);
  const purchasePrice = Number(selectedCar?.purchase_price ?? 0);
  const finalPrice = Math.max(0, Number(form.selling_price || 0) - Number(form.discount || 0));
  const cur = currentBranch?.currency;

  return (
    <AppLayout title="Sales">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Sales</h2>
            <p className="text-sm text-muted-foreground">Record, track, and analyze every sale.</p>
          </div>
          <div className="flex gap-2">
            <Button variant={showCancelled ? "outline" : "secondary"} onClick={() => setShowCancelled(!showCancelled)}>
              {showCancelled ? "View Active" : "Cancellation Log"}
            </Button>
            <Button variant="premium" onClick={openCreate}><Plus className="w-4 h-4" /> Record Sale</Button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard className="glass-card" label={showCancelled ? "Cancelled" : "Total Sales"} value={summary.count} icon={<DollarSign className="w-5 h-5" />} />
          <StatCard className="glass-card" label="Revenue" value={formatCurrency(summary.revenue, cur)} icon={<Receipt className="w-5 h-5" />} variant="success" />
          <StatCard className="glass-card" label="Total Profit" value={formatCurrency(summary.profit, cur)} icon={<TrendingUp className="w-5 h-5 text-electric" />} variant="success" />
          <StatCard className="glass-card" label="Total Loss" value={formatCurrency(summary.loss, cur)} icon={<TrendingDown className="w-5 h-5" />} variant={summary.loss > 0 ? "destructive" : "default"} />
        </div>

        {/* Filters */}
        <Card className="p-4 glass-panel border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by customer, car or sale ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={methodFilter} onValueChange={setMethodFilter}>
              <SelectTrigger><SelectValue placeholder="Payment" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All methods</SelectItem>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="transfer">Transfer</SelectItem>
                <SelectItem value="installment">Installment</SelectItem>
              </SelectContent>
            </Select>
            <Select value={profitFilter} onValueChange={setProfitFilter}>
              <SelectTrigger><SelectValue placeholder="Result" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Profit & Loss</SelectItem>
                <SelectItem value="profit">Profit only</SelectItem>
                <SelectItem value="loss">Loss only</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} placeholder="From" />
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} placeholder="To" />
            </div>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center glass-panel border-white/5">
            <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
              <DollarSign className="w-10 h-10 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground font-medium text-lg">No sales match your filters.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden glass-panel border-white/5">
            <Table>
              <TableHeader className="glass-header">
                <TableRow className="border-white/10 hover:bg-white/5">
                  <TableHead className="text-white/70">Sale ID</TableHead>
                  <TableHead className="text-white/70">Receipt</TableHead>
                  <TableHead className="text-white/70">Vehicle</TableHead>
                  <TableHead className="text-white/70">Customer</TableHead>
                  <TableHead className="text-right text-white/70">Final Price</TableHead>
                  <TableHead className="text-right text-white/70">Net P/L</TableHead>
                  <TableHead className="text-white/70">Method</TableHead>
                  <TableHead className="text-white/70">Date</TableHead>
                  <TableHead className="text-right text-white/70">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((s) => {
                  const profit = profitOf(s);
                  return (
                    <TableRow key={s.id} className="cursor-pointer border-white/5 hover:bg-white/[0.03] transition-colors" onClick={() => navigate(`/admin/sales/${s.id}`)}>
                      <TableCell className="font-mono text-xs text-muted-foreground">{s.code ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{receiptBySale[s.id] ?? "—"}</TableCell>
                      <TableCell className="font-medium text-white group-hover:text-electric transition-colors">
                        {s.cars ? `${s.cars.year} ${s.cars.make} ${s.cars.model}` : "—"}
                      </TableCell>
                      <TableCell>{s.customers?.full_name ?? <span className="text-muted-foreground text-xs uppercase tracking-widest">Walk-in</span>}</TableCell>
                      <TableCell className="text-right font-mono font-medium text-electric neon-glow">{formatCurrency(s.final_price, cur)}</TableCell>
                      <TableCell className={`text-right font-mono ${profit >= 0 ? "text-success" : "text-destructive"}`}>
                        {formatCurrency(profit, cur)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="capitalize">{s.payment_method}</Badge>
                        {showCancelled && s.cancellation_reason && (
                          <div className="text-xs text-muted-foreground mt-1 max-w-[200px] truncate" title={s.cancellation_reason}>
                            Reason: {s.cancellation_reason}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">{formatDate(showCancelled ? s.cancelled_at ?? s.sale_date : s.sale_date)}</TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" title="View" onClick={() => navigate(`/admin/sales/${s.id}`)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          {!showCancelled && <>
                            <Button size="icon" variant="ghost" title="Receipt" onClick={() => setReceiptSaleId(s.id)}>
                              <FileText className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" title="Edit" onClick={() => openEdit(s)}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                            <Button size="icon" variant="ghost" title="Cancel" onClick={() => setToDelete(s)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </>}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setEditing(null); setForm(emptyForm); } }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.code ?? "Sale"}` : "Record New Sale"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Vehicle *</Label>
              {editing ? (
                <Input disabled value={editing.cars ? `${editing.cars.year} ${editing.cars.make} ${editing.cars.model}` : "—"} />
              ) : (
                <Select value={form.car_id} onValueChange={(v) => {
                  const car = cars.find((c) => c.id === v);
                  setForm({ ...form, car_id: v, selling_price: car?.selling_price?.toString() ?? form.selling_price });
                }}>
                  <SelectTrigger><SelectValue placeholder="Choose available car" /></SelectTrigger>
                  <SelectContent>
                    {cars.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.code ? `${c.code} · ` : ""}{c.year} {c.make} {c.model}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Customer</Label>
              <Select value={form.customer_id || "walkin"} onValueChange={(v) => setForm({ ...form, customer_id: v === "walkin" ? "" : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="walkin">Walk-in / not specified</SelectItem>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.code ? `${c.code} · ` : ""}{c.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.payment_method === "installment" && !form.customer_id && (
                <p className="text-xs text-destructive mt-1">
                  ⚠️ Installment sales require a registered customer
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Purchase Price</Label>
                <Input value={purchasePrice ? formatCurrency(purchasePrice, cur) : "—"} disabled />
              </div>
              <div className="space-y-1.5">
                <Label>Selling Price *</Label>
                <Input type="number" step="0.01" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Discount</Label>
                <Input type="number" step="0.01" value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Final Price</Label>
                <Input value={formatCurrency(finalPrice, cur)} disabled className="font-semibold" />
              </div>
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select value={form.payment_method} onValueChange={(v: any) => setForm({ ...form, payment_method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="transfer">Bank Transfer</SelectItem>
                    <SelectItem value="installment">Installment</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Sale Date</Label>
                <Input type="date" value={form.sale_date} onChange={(e) => setForm({ ...form, sale_date: e.target.value })} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">{editing ? "Save Changes" : "Record Sale"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => { if (!o) { setToDelete(null); setCancelReason(""); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel sale {toDelete?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              Car returns to <strong>Available</strong>, invoice marked <strong>VOID</strong>, and any installment plan is cancelled.
              The cancelled sale stays in the Cancellation Log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5">
            <Label>Cancellation reason *</Label>
            <Textarea
              rows={3}
              placeholder="e.g. Customer changed mind, payment failed, vehicle issue…"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep sale</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm Cancel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReceiptDialog
        open={!!receiptSaleId}
        onOpenChange={(o) => !o && setReceiptSaleId(null)}
        saleId={receiptSaleId}
        currency={cur}
      />

      <InstallmentSetupDialog
        open={!!installmentSale}
        onOpenChange={(o) => !o && setInstallmentSale(null)}
        sale={installmentSale}
        currency={cur}
        onCreated={load}
      />
    </AppLayout>
  );
}
