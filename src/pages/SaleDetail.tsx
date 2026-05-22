import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Trash2, Car as CarIcon, User as UserIcon, Receipt, TrendingUp, TrendingDown, FileText, ExternalLink } from "lucide-react";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { toast } from "sonner";
import { formatCurrency, formatDate } from "@/lib/format";
import { useBranch } from "@/contexts/BranchContext";

export default function SaleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const [sale, setSale] = useState<any | null>(null);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDel, setConfirmDel] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    setLoading(true);
    // Fetch sale with cars and customers
    const { data, error } = await supabase
      .from("sales")
      .select("*, cars(*), customers(*), installment_plans(id)")
      .eq("id", id!)
      .maybeSingle();
    if (error) toast.error(error.message);
    
    // Fetch related invoices separately
    let invoices: any[] = [];
    if (data) {
      const { data: invData } = await supabase
        .from("invoices")
        .select("id, type")
        .eq("sale_id", id!);
      invoices = invData ?? [];
    }
    
    setSale(data ? { ...data, invoices } : null);
    if (data?.car_id) {
      const { data: ex } = await supabase
        .from("car_expenses")
        .select("*, expense_categories(name)")
        .eq("car_id", data.car_id)
        .order("expense_date", { ascending: false });
      setExpenses(ex ?? []);
    }
    setLoading(false);
  }

  async function handleDelete() {
    if (!sale) return;
    const { error } = await supabase.from("sales").delete().eq("id", sale.id);
    if (error) return toast.error(error.message);
    toast.success("Sale cancelled — car returned to inventory");
    navigate("/admin/sales");
  }

  if (loading) return <AppLayout title="Sale"><div className="p-6 text-muted-foreground">Loading…</div></AppLayout>;
  if (!sale) return <AppLayout title="Sale"><div className="p-6">Not found.</div></AppLayout>;

  const cur = currentBranch?.currency;
  const purchase = Number(sale.cars?.purchase_price ?? 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0);
  const totalCost = purchase + totalExpenses;
  const finalPrice = Number(sale.final_price ?? sale.selling_price ?? 0);
  const profit = finalPrice - totalCost;
  const profitable = profit >= 0;

  return (
    <AppLayout title={sale.code ?? "Sale"}>
      <div className="space-y-6 max-w-6xl">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/admin/sales")}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setReceiptOpen(true)}>
              <FileText className="w-4 h-4" /> View Receipt
            </Button>
            {sale?.invoices?.find((i: any) => i.type === "sale") && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/admin/invoices" state={{ targetId: sale.invoices.find((i: any) => i.type === "sale").id }}>
                  <ExternalLink className="w-4 h-4 mr-1" /> View Invoice
                </Link>
              </Button>
            )}
            {sale?.payment_method === "installment" && sale?.installment_plans?.[0] && (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/admin/installments/${sale.installment_plans[0].id}`}>
                  <ExternalLink className="w-4 h-4 mr-1" /> View Plan
                </Link>
              </Button>
            )}
            <Button variant="destructive" size="sm" onClick={() => setConfirmDel(true)}>
              <Trash2 className="w-4 h-4" /> Cancel Sale
            </Button>
          </div>
        </div>

        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-muted-foreground">{sale.code}</div>
              <h1 className="text-2xl font-bold mt-1">
                {sale.cars ? `${sale.cars.year} ${sale.cars.make} ${sale.cars.model}` : "—"}
              </h1>
              <div className="flex gap-2 mt-2">
                <Badge variant="secondary" className="capitalize">{sale.payment_method}</Badge>
                <Badge variant="outline">{formatDate(sale.sale_date)}</Badge>
              </div>
            </div>
            <div className={`text-right rounded-lg px-4 py-3 ${profitable ? "bg-success/10" : "bg-destructive/10"}`}>
              <div className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                {profitable ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                Net {profitable ? "Profit" : "Loss"}
              </div>
              <div className={`text-2xl font-bold font-mono ${profitable ? "text-success" : "text-destructive"}`}>
                {formatCurrency(profit, cur)}
              </div>
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="p-6">
            <h2 className="font-semibold mb-4 flex items-center gap-2"><CarIcon className="w-5 h-5" /> Vehicle</h2>
            {sale.cars ? (
              <div className="space-y-2 text-sm">
                <Row label="Code" value={sale.cars.code} />
                <Row label="Make / Model" value={`${sale.cars.make} ${sale.cars.model}`} />
                <Row label="Year" value={sale.cars.year} />
                <Row label="VIN" value={sale.cars.vin} />
                <Row label="Color" value={sale.cars.color} />
                <Row label="Mileage" value={sale.cars.mileage ? `${sale.cars.mileage} km` : "—"} />
                <div className="pt-2">
                  <Link to={`/admin/inventory/${sale.cars.id}`} className="text-primary text-sm hover:underline">
                    View vehicle →
                  </Link>
                </div>
              </div>
            ) : <p className="text-sm text-muted-foreground">Vehicle removed.</p>}
          </Card>

          <Card className="p-6">
            <h2 className="font-semibold mb-4 flex items-center gap-2"><UserIcon className="w-5 h-5" /> Customer</h2>
            {sale.customers ? (
              <div className="space-y-2 text-sm">
                <Row label="Code" value={sale.customers.code} />
                <Row label="Name" value={sale.customers.full_name} />
                <Row label="Phone" value={sale.customers.phone} />
                <Row label="Email" value={sale.customers.email} />
                <div className="pt-2">
                  <Link to={`/admin/customers/${sale.customers.id}`} className="text-primary text-sm hover:underline">
                    View customer →
                  </Link>
                </div>
              </div>
            ) : <p className="text-sm text-muted-foreground">Walk-in / no customer linked.</p>}
          </Card>
        </div>

        <Card className="p-6">
          <h2 className="font-semibold mb-4 flex items-center gap-2"><Receipt className="w-5 h-5" /> Price Breakdown</h2>
          <div className="space-y-2 text-sm">
            <Row label="Selling Price" value={formatCurrency(sale.selling_price, cur)} />
            <Row label="Discount" value={`− ${formatCurrency(sale.discount, cur)}`} />
            <div className="border-t pt-2">
              <Row label={<span className="font-semibold">Final Price</span>} value={<span className="font-semibold font-mono">{formatCurrency(finalPrice, cur)}</span>} />
            </div>
            <div className="pt-4">
              <Row label="Purchase Price" value={`− ${formatCurrency(purchase, cur)}`} />
              <Row label={`Linked Expenses (${expenses.length})`} value={`− ${formatCurrency(totalExpenses, cur)}`} />
              <div className="border-t pt-2">
                <Row label={<span className="font-semibold">Total Car Cost</span>} value={<span className="font-mono">{formatCurrency(totalCost, cur)}</span>} />
              </div>
            </div>
            <div className={`mt-3 rounded-md p-3 ${profitable ? "bg-success/10" : "bg-destructive/10"}`}>
              <div className="flex justify-between items-center">
                <span className="font-semibold">Net {profitable ? "Profit" : "Loss"}</span>
                <span className={`font-bold font-mono text-lg ${profitable ? "text-success" : "text-destructive"}`}>
                  {formatCurrency(profit, cur)}
                </span>
              </div>
            </div>
          </div>
        </Card>

        {expenses.length > 0 && (
          <Card className="p-6">
            <h2 className="font-semibold mb-4">Linked Car Expenses</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2 pr-4">Date</th>
                    <th className="text-left py-2 pr-4">Category</th>
                    <th className="text-left py-2 pr-4">Description</th>
                    <th className="text-right py-2">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {expenses.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2 pr-4">{formatDate(e.expense_date)}</td>
                      <td className="py-2 pr-4">{e.expense_categories?.name ?? "—"}</td>
                      <td className="py-2 pr-4">{e.description ?? "—"}</td>
                      <td className="py-2 text-right font-mono">{formatCurrency(e.amount, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {sale.notes && (
          <Card className="p-6">
            <h2 className="font-semibold mb-2">Notes</h2>
            <p className="text-sm whitespace-pre-wrap">{sale.notes}</p>
          </Card>
        )}
      </div>

      <AlertDialog open={confirmDel} onOpenChange={setConfirmDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this sale?</AlertDialogTitle>
            <AlertDialogDescription>
              The car will be returned to <strong>Available</strong> inventory and the customer's purchase count will update.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep sale</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm Cancel
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReceiptDialog
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        saleId={sale.id}
        currency={cur}
      />
    </AppLayout>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">{value || "—"}</span>
    </div>
  );
}
