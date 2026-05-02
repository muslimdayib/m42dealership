import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Printer, Download, Share2, Loader2 } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";

type Settings = {
  business_name?: string;
  logo_url?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  footer_message?: string | null;
  terms?: string | null;
};

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  receiptId?: string | null;
  saleId?: string | null;
  currency?: string;
}

type ExpenseLine = {
  id: string;
  description: string | null;
  amount: number;
  expense_date: string;
  category_name?: string | null;
};

export function ReceiptDialog({ open, onOpenChange, receiptId, saleId, currency = "USD" }: Props) {
  const [loading, setLoading] = useState(true);
  const [receipt, setReceipt] = useState<any | null>(null);
  const [settings, setSettings] = useState<Settings>({});
  const [expenses, setExpenses] = useState<ExpenseLine[]>([]);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      setLoading(true);
      let r: any = null;
      if (receiptId) {
        const { data } = await supabase.from("receipts").select("*").eq("id", receiptId).maybeSingle();
        r = data;
      } else if (saleId) {
        const { data } = await supabase
          .from("receipts")
          .select("*")
          .eq("sale_id", saleId)
          .order("issued_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        r = data;
      }
      setReceipt(r);

      // Fetch settings: branch-specific first, fallback to global
      let branchId = r?.branch_id ?? null;
      let s: Settings | null = null;
      if (branchId) {
        const { data } = await supabase.from("business_settings").select("*").eq("branch_id", branchId).maybeSingle();
        s = data;
      }
      if (!s) {
        const { data } = await supabase.from("business_settings").select("*").is("branch_id", null).maybeSingle();
        s = data;
      }
      setSettings(s ?? {});

      // Fetch linked car expenses for cost breakdown
      const carId = r?.snapshot?.car?.id;
      if (carId) {
        const { data: exp } = await supabase
          .from("car_expenses")
          .select("id, description, amount, expense_date, category_id, expense_categories(name)")
          .eq("car_id", carId)
          .order("expense_date", { ascending: true });
        setExpenses(
          (exp ?? []).map((e: any) => ({
            id: e.id,
            description: e.description,
            amount: Number(e.amount ?? 0),
            expense_date: e.expense_date,
            category_name: e.expense_categories?.name ?? null,
          }))
        );
      } else {
        setExpenses([]);
      }
      setLoading(false);
    })();
  }, [open, receiptId, saleId]);

  function handlePrint() {
    const node = printRef.current;
    if (!node) return;
    const w = window.open("", "_blank", "width=900,height=1200");
    if (!w) return toast.error("Pop-up blocked. Allow pop-ups to print.");
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((n) => n.outerHTML)
      .join("\n");
    w.document.write(`<!doctype html><html><head><title>${receipt?.code ?? "Receipt"}</title>${styles}
      <style>
        @page { size: A4; margin: 14mm; }
        body { background: #fff !important; color: #000 !important; font-family: ui-sans-serif, system-ui, sans-serif; }
        .no-print { display: none !important; }
      </style>
    </head><body>${node.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 350);
  }

  async function handleDownloadPdf() {
    handlePrint(); // browser "Save as PDF" path — works without extra deps
  }

  function handleShareWhatsApp() {
    if (!receipt) return;
    const snap = receipt.snapshot ?? {};
    const car = snap.car ?? {};
    const cust = snap.customer ?? {};
    const text =
      `🧾 ${receipt.code} — ${settings.business_name ?? "Receipt"}\n` +
      `Sale: ${snap.sale_code ?? "—"} (${snap.sale_date ?? ""})\n` +
      `Vehicle: ${car.year ?? ""} ${car.make ?? ""} ${car.model ?? ""}\n` +
      `Customer: ${cust.full_name ?? "Walk-in"}\n` +
      `Total: ${formatCurrency(snap.final_price, currency)}\n` +
      `Payment: ${snap.payment_method ?? "—"}`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-3">
            <span>{receipt?.code ?? "Receipt"}</span>
            <div className="flex gap-2 no-print mr-8">
              <Button size="sm" variant="outline" onClick={handlePrint}><Printer className="w-4 h-4" /> Print</Button>
              <Button size="sm" variant="outline" onClick={handleDownloadPdf}><Download className="w-4 h-4" /> PDF</Button>
              <Button size="sm" variant="outline" onClick={handleShareWhatsApp}><Share2 className="w-4 h-4" /> WhatsApp</Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading receipt…
          </div>
        ) : !receipt ? (
          <div className="py-8 text-center text-muted-foreground">No receipt found for this sale.</div>
        ) : (
          <div ref={printRef}>
            <ReceiptBody receipt={receipt} settings={settings} currency={currency} expenses={expenses} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReceiptBody({ receipt, settings, currency, expenses }: { receipt: any; settings: Settings; currency: string; expenses: ExpenseLine[] }) {
  const snap = receipt.snapshot ?? {};
  const car = snap.car ?? {};
  const cust = snap.customer ?? {};
  const sellingPrice = Number(snap.selling_price ?? 0);
  const discount = Number(snap.discount ?? 0);
  const finalPrice = Number(snap.final_price ?? sellingPrice - discount);
  const amountPaid = Number(receipt.amount_paid ?? 0);
  const balance = Number(receipt.balance_remaining ?? 0);

  return (
    <div className="bg-white text-black p-8 rounded-md border" style={{ colorScheme: "light" }}>
      {/* Header */}
      <div className="flex items-start justify-between border-b border-gray-300 pb-4">
        <div className="flex gap-4 items-start">
          {settings.logo_url && (
            <img src={settings.logo_url} alt="logo" className="w-16 h-16 object-contain rounded" />
          )}
          <div>
            <h1 className="text-2xl font-bold">{settings.business_name ?? "Taaj Motors"}</h1>
            {settings.address && <p className="text-sm text-gray-600">{settings.address}</p>}
            <p className="text-sm text-gray-600">
              {settings.phone}{settings.phone && settings.email ? " · " : ""}{settings.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wider text-gray-500">Receipt</div>
          <div className="text-xl font-mono font-bold">{receipt.code}</div>
          <div className="text-xs text-gray-600 mt-1">Sale ref: {snap.sale_code ?? "—"}</div>
          <div className="text-xs text-gray-600">Date: {formatDate(snap.sale_date)}</div>
        </div>
      </div>

      {/* Customer + Vehicle */}
      <div className="grid grid-cols-2 gap-6 mt-6">
        <Section title="Customer">
          <Row label="Customer ID" value={cust.code} />
          <Row label="Name" value={cust.full_name ?? "Walk-in"} />
          <Row label="Phone" value={cust.phone} />
          <Row label="Email" value={cust.email} />
          <Row label="Address" value={cust.address} />
        </Section>

        <Section title="Vehicle">
          <Row label="Code" value={car.code} />
          <Row label="Make / Model" value={`${car.make ?? ""} ${car.model ?? ""}`.trim()} />
          <Row label="Year" value={car.year} />
          <Row label="VIN" value={car.vin} />
          <Row label="Color" value={car.color} />
          <Row label="Mileage" value={car.mileage ? `${car.mileage} km` : ""} />
          <Row label="Condition" value={car.condition} />
          <Row label="Title" value={car.title_type} />
        </Section>
      </div>

      {/* Payment breakdown */}
      <div className="mt-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-3">Payment</h3>
        <table className="w-full text-sm">
          <tbody>
            <tr><td className="py-1.5 text-gray-600">Selling Price</td><td className="py-1.5 text-right font-mono">{formatCurrency(sellingPrice, currency)}</td></tr>
            <tr><td className="py-1.5 text-gray-600">Discount</td><td className="py-1.5 text-right font-mono">− {formatCurrency(discount, currency)}</td></tr>
            <tr className="border-t border-gray-300">
              <td className="py-2 font-semibold">Final Price</td>
              <td className="py-2 text-right font-mono font-bold text-base">{formatCurrency(finalPrice, currency)}</td>
            </tr>
            <tr><td className="py-1.5 text-gray-600">Payment Method</td><td className="py-1.5 text-right capitalize">{snap.payment_method}</td></tr>
            <tr><td className="py-1.5 text-gray-600">Amount Paid</td><td className="py-1.5 text-right font-mono">{formatCurrency(amountPaid, currency)}</td></tr>
            {balance > 0 && (
              <tr><td className="py-1.5 text-gray-600">Balance Remaining</td><td className="py-1.5 text-right font-mono font-semibold">{formatCurrency(balance, currency)}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cost breakdown — purchase + linked car expenses */}
      {(() => {
        const purchasePrice = Number(car.purchase_price ?? 0);
        const expensesTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        const totalCost = purchasePrice + expensesTotal;
        const netProfit = finalPrice - totalCost;
        return (
          <div className="mt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-3">
              Cost Breakdown
            </h3>
            <table className="w-full text-sm">
              <tbody>
                <tr>
                  <td className="py-1.5 text-gray-600">Vehicle Purchase Price</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(purchasePrice, currency)}</td>
                </tr>
                {expenses.length > 0 && (
                  <tr>
                    <td colSpan={2} className="pt-3 pb-1 text-xs uppercase tracking-wide text-gray-500">
                      Linked Car Expenses
                    </td>
                  </tr>
                )}
                {expenses.map((e) => (
                  <tr key={e.id} className="border-t border-gray-100">
                    <td className="py-1.5 text-gray-700">
                      <div>{e.category_name ?? "Expense"}{e.description ? ` — ${e.description}` : ""}</div>
                      <div className="text-xs text-gray-400">{formatDate(e.expense_date)}</div>
                    </td>
                    <td className="py-1.5 text-right font-mono">{formatCurrency(e.amount, currency)}</td>
                  </tr>
                ))}
                {expenses.length > 0 && (
                  <tr className="border-t border-gray-200">
                    <td className="py-1.5 text-gray-600">Expenses Subtotal</td>
                    <td className="py-1.5 text-right font-mono">{formatCurrency(expensesTotal, currency)}</td>
                  </tr>
                )}
                <tr className="border-t border-gray-300">
                  <td className="py-2 font-semibold">Total Cost</td>
                  <td className="py-2 text-right font-mono font-bold">{formatCurrency(totalCost, currency)}</td>
                </tr>
                <tr className="border-t border-gray-300">
                  <td className="py-2 font-semibold">Net {netProfit >= 0 ? "Profit" : "Loss"}</td>
                  <td className={`py-2 text-right font-mono font-bold ${netProfit >= 0 ? "text-green-700" : "text-red-700"}`}>
                    {formatCurrency(netProfit, currency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        );
      })()}

      {snap.notes && (
        <div className="mt-4 text-sm">
          <div className="font-semibold text-gray-700">Notes</div>
          <p className="whitespace-pre-wrap text-gray-700">{snap.notes}</p>
        </div>
      )}

      {/* Footer */}
      <div className="mt-8 border-t border-gray-300 pt-4 text-sm">
        <p className="text-center font-semibold">{settings.footer_message ?? "Thank you for your business!"}</p>
        {settings.terms && <p className="text-xs text-gray-500 text-center mt-1">{settings.terms}</p>}
      </div>

      <div className="grid grid-cols-2 gap-12 mt-10 text-sm">
        <div>
          <div className="border-t border-gray-400 pt-1">Seller signature</div>
        </div>
        <div>
          <div className="border-t border-gray-400 pt-1">Buyer signature</div>
        </div>
      </div>
      <div className="mt-8 flex justify-end">
        <div className="w-32 h-20 border border-dashed border-gray-300 rounded flex items-center justify-center text-xs text-gray-400">
          Stamp / Seal
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-2">{title}</h3>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: any }) {
  if (!value) return null;
  return (
    <div className="flex justify-between text-sm gap-4">
      <span className="text-gray-500">{label}</span>
      <span className="text-right">{String(value)}</span>
    </div>
  );
}
