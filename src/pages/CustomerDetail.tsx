import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { CustomerTag } from "./Customers";
import { ArrowLeft, Trash2, Mail, Phone, MapPin, IdCard, StickyNote, ShoppingBag, DollarSign, Pencil, FileText } from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import { CustomerEditDialog } from "@/components/CustomerEditDialog";
import { ReceiptDialog } from "@/components/ReceiptDialog";

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<any | null>(null);
  const [sales, setSales] = useState<any[]>([]);
  const [cars, setCars] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [confirmDel, setConfirmDel] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [receiptSaleId, setReceiptSaleId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      const { data: c, error } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
      if (error) toast.error(error.message);
      setCustomer(c);
      const { data: s } = await supabase.from("sales").select("*").eq("customer_id", id).order("sale_date", { ascending: false });
      setSales(s ?? []);
      const carIds = Array.from(new Set((s ?? []).map((x: any) => x.car_id).filter(Boolean)));
      if (carIds.length) {
        const { data: cs } = await supabase.from("cars").select("id, code, make, model, year").in("id", carIds);
        const map: Record<string, any> = {};
        (cs ?? []).forEach((row: any) => { map[row.id] = row; });
        setCars(map);
      }
      setLoading(false);
    })();
  }, [id]);

  async function handleDelete() {
    if (!customer) return;
    const { error } = await supabase
      .from("customers")
      .update({ deleted_at: new Date().toISOString() } as any)
      .eq("id", customer.id);
    if (error) return toast.error(error.message);
    toast.success(sales.length > 0 ? "Customer archived (history preserved)" : "Customer deleted");
    navigate("/admin/customers");
  }

  if (loading) return <AppLayout title="Customer"><div className="p-6 text-muted-foreground">Loading…</div></AppLayout>;
  if (!customer) return <AppLayout title="Customer"><div className="p-6">Not found.</div></AppLayout>;

  const totalSpent = sales.reduce((sum, s) => sum + Number(s.final_price ?? s.selling_price ?? 0), 0);
  const purchases = sales.length;

  const Field = ({ icon: Icon, label, value }: { icon: any; label: string; value?: string | null }) => (
    <div className="flex items-start gap-3">
      <Icon className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-sm font-medium break-words">{value || "—"}</div>
      </div>
    </div>
  );

  return (
    <AppLayout title="Customer Profile">
      <div className="space-y-6 max-w-6xl">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/admin/customers")}>
            <ArrowLeft className="w-4 h-4" /> Back
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              <Pencil className="w-4 h-4" /> Edit
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setConfirmDel(true)}>
              <Trash2 className="w-4 h-4" /> Delete
            </Button>
          </div>
        </div>

        <Card className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <div className="text-xs font-mono text-muted-foreground">{customer.code ?? "—"}</div>
              <h1 className="text-2xl font-bold mt-1">{customer.full_name}</h1>
              <div className="mt-2"><CustomerTag count={purchases} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:text-right">
              <div>
                <div className="text-xs text-muted-foreground">Cars Purchased</div>
                <div className="text-2xl font-bold">{purchases}</div>
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Total Spent</div>
                <div className="text-2xl font-bold">{formatCurrency(totalSpent)}</div>
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">Basic Info</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field icon={Mail} label="Email" value={customer.email} />
            <Field icon={Phone} label="Phone" value={customer.phone} />
            <Field icon={MapPin} label="Address" value={customer.address} />
            <Field icon={IdCard} label="National ID / Passport" value={customer.national_id} />
            <div className="sm:col-span-2">
              <Field icon={StickyNote} label="Notes" value={customer.notes} />
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5" /> Purchase History
          </h2>
          {sales.length === 0 ? (
            <p className="text-sm text-muted-foreground">No purchases yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-xs uppercase text-muted-foreground border-b">
                  <tr>
                    <th className="text-left py-2 pr-4">Car</th>
                    <th className="text-left py-2 pr-4">Date</th>
                    <th className="text-right py-2 pr-4">Price</th>
                    <th className="text-right py-2">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sales.map((s) => {
                    const car = cars[s.car_id];
                    return (
                      <tr key={s.id} className="hover:bg-secondary/30">
                        <td className="py-3 pr-4 cursor-pointer" onClick={() => navigate(`/admin/sales/${s.id}`)}>
                          {car ? (
                            <div>
                              <div className="font-medium">{car.year} {car.make} {car.model}</div>
                              <div className="text-xs font-mono text-muted-foreground">{car.code}</div>
                            </div>
                          ) : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="py-3 pr-4">{s.sale_date ? new Date(s.sale_date).toLocaleDateString() : "—"}</td>
                        <td className="py-3 pr-4 text-right font-mono">{formatCurrency(Number(s.final_price ?? s.selling_price ?? 0))}</td>
                        <td className="py-3 text-right">
                          <Button size="sm" variant="ghost" onClick={() => setReceiptSaleId(s.id)}>
                            <FileText className="w-4 h-4" /> Print
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t font-semibold">
                  <tr>
                    <td className="py-3 pr-4 flex items-center gap-1.5"><DollarSign className="w-4 h-4" /> Total</td>
                    <td></td>
                    <td className="py-3 pr-4 text-right font-mono">{formatCurrency(totalSpent)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Card>
      </div>

      <CustomerEditDialog
        customer={customer}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={(updated) => setCustomer((prev: any) => ({ ...prev, ...updated }))}
      />

      <ReceiptDialog
        open={!!receiptSaleId}
        onOpenChange={(o) => !o && setReceiptSaleId(null)}
        saleId={receiptSaleId}
      />

      <AlertDialog open={confirmDel} onOpenChange={setConfirmDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this customer?</AlertDialogTitle>
            <AlertDialogDescription>
              {sales.length > 0
                ? `This customer has ${sales.length} purchase(s). They will be archived (hidden from the list) but their sales history will be preserved.`
                : "This action will remove the customer from the list."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
