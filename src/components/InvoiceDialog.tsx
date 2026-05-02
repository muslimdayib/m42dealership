import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Printer, Download, Share2, Loader2, Copy } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  invoiceId?: string | null;
}

const TYPE_TITLE: Record<string, string> = {
  sale: "Sale Invoice", installment: "Installment Receipt", repair: "Repair Invoice",
  service: "Service Invoice", proforma: "Proforma Invoice",
};

export function InvoiceDialog({ open, onOpenChange, invoiceId }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [inv, setInv] = useState<any>(null);
  const [settings, setSettings] = useState<any>({});
  const [extra, setExtra] = useState<any>({}); // sale, plan, repair, payments
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || !invoiceId) return;
    (async () => {
      setLoading(true);
      const { data: i } = await supabase
        .from("invoices")
        .select("*, customers(*), cars(*)")
        .eq("id", invoiceId).maybeSingle();
      setInv(i);

      let s: any = null;
      if (i?.branch_id) {
        const { data } = await supabase.from("business_settings").select("*").eq("branch_id", i.branch_id).maybeSingle();
        s = data;
      }
      if (!s) {
        const { data } = await supabase.from("business_settings").select("*").is("branch_id", null).maybeSingle();
        s = data;
      }
      setSettings(s ?? {});

      const ex: any = {};
      if (i?.sale_id) {
        const { data } = await supabase.from("sales").select("*").eq("id", i.sale_id).maybeSingle();
        ex.sale = data;
      }
      if (i?.installment_plan_id) {
        const { data } = await supabase.from("installment_plans").select("*").eq("id", i.installment_plan_id).maybeSingle();
        ex.plan = data;
        const { data: pays } = await supabase.from("installment_payments").select("*").eq("plan_id", i.installment_plan_id).order("payment_number");
        ex.payments = pays ?? [];
      }
      if (i?.repair_id) {
        const { data } = await supabase.from("repairs").select("*").eq("id", i.repair_id).maybeSingle();
        ex.repair = data;
      }
      setExtra(ex);
      setLoading(false);
    })();
  }, [open, invoiceId]);

  function handlePrint() {
    const node = printRef.current;
    if (!node) return;
    const w = window.open("", "_blank", "width=900,height=1200");
    if (!w) return toast.error("Pop-up blocked. Allow pop-ups to print.");
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((n) => n.outerHTML).join("\n");
    w.document.write(`<!doctype html><html><head><title>${inv?.code ?? "Invoice"}</title>${styles}
      <style>@page{size:A4;margin:14mm;}body{background:#fff!important;color:#000!important;font-family:ui-sans-serif,system-ui,sans-serif;}.no-print{display:none!important;}</style>
      </head><body>${node.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 350);
  }

  function shareWhatsApp() {
    if (!inv) return;
    const text = `🧾 ${inv.code} — ${settings.business_name ?? ""}\nAmount: ${formatCurrency(inv.amount, inv.currency)}\nDate: ${formatDate(inv.issued_at)}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }

  async function duplicate() {
    if (!inv) return;
    const { id, code, created_at, updated_at, issued_at, ...rest } = inv;
    const { data, error } = await supabase.from("invoices").insert({
      ...rest,
      created_by: user?.id ?? null,
      snapshot: inv.snapshot ?? {},
    }).select().single();
    if (error) return toast.error(error.message);
    toast.success(`Duplicated as ${data.code}`);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-3">
            <span>{inv ? `${TYPE_TITLE[inv.type]} · ${inv.code}` : "Invoice"}</span>
            <div className="flex gap-2 mr-8 no-print">
              <Button size="sm" variant="outline" onClick={handlePrint}><Printer className="w-4 h-4" /> Print</Button>
              <Button size="sm" variant="outline" onClick={handlePrint}><Download className="w-4 h-4" /> PDF</Button>
              <Button size="sm" variant="outline" onClick={shareWhatsApp}><Share2 className="w-4 h-4" /> WhatsApp</Button>
              <Button size="sm" variant="outline" onClick={duplicate}><Copy className="w-4 h-4" /> Duplicate</Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading…
          </div>
        ) : !inv ? (
          <div className="py-8 text-center text-muted-foreground">Invoice not found.</div>
        ) : (
          <div ref={printRef}>
            <InvoiceBody inv={inv} settings={settings} extra={extra} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InvoiceBody({ inv, settings, extra }: { inv: any; settings: any; extra: any }) {
  const cust = inv.customers ?? {};
  const car = inv.cars ?? {};
  const cur = inv.currency || "USD";
  const isInstallment = inv.type === "installment";
  const isRepair = inv.type === "repair";
  const isProforma = inv.type === "proforma";

  return (
    <div className="bg-white text-black p-8 rounded-md border" style={{ colorScheme: "light" }}>
      {/* Header */}
      <div className="flex items-start justify-between border-b border-gray-300 pb-4">
        <div className="flex gap-4 items-start">
          {settings.logo_url && <img src={settings.logo_url} alt="logo" className="w-16 h-16 object-contain rounded" />}
          <div>
            <h1 className="text-2xl font-bold">{settings.business_name ?? "Taaj Motors"}</h1>
            {settings.address && <p className="text-sm text-gray-600">{settings.address}</p>}
            <p className="text-sm text-gray-600">{settings.phone}{settings.phone && settings.email ? " · " : ""}{settings.email}</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wider text-gray-500">{TYPE_TITLE[inv.type]}{isProforma && " (Not a tax invoice)"}</div>
          <div className="text-xl font-mono font-bold">{inv.code}</div>
          <div className="text-xs text-gray-600 mt-1">Date: {formatDate(inv.issued_at)}</div>
          {inv.due_date && <div className="text-xs text-gray-600">Due: {formatDate(inv.due_date)}</div>}
        </div>
      </div>

      {/* Buyer + Vehicle */}
      <div className="grid grid-cols-2 gap-6 mt-6">
        <Section title="Bill To">
          <Row label="Customer ID" value={cust.code} />
          <Row label="Name" value={cust.full_name ?? "Walk-in"} />
          <Row label="Phone" value={cust.phone} />
          <Row label="Email" value={cust.email} />
          <Row label="Address" value={cust.address} />
          <Row label="National ID" value={cust.national_id} />
        </Section>
        {car?.id && (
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
        )}
      </div>

      {/* Body — varies by type */}
      {isRepair && extra.repair && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-3">Repair Details</h3>
          <Row label="Description" value={extra.repair.issue_description} />
          <Row label="Mechanic" value={extra.repair.mechanic_name} />
          <Row label="Parts Used" value={extra.repair.parts_used} />
          <table className="w-full text-sm mt-3">
            <tbody>
              <tr><td className="py-1.5 text-gray-600">Parts Cost</td><td className="py-1.5 text-right font-mono">{formatCurrency(extra.repair.parts_cost, cur)}</td></tr>
              <tr><td className="py-1.5 text-gray-600">Labor Cost</td><td className="py-1.5 text-right font-mono">{formatCurrency(extra.repair.labor_cost, cur)}</td></tr>
              <tr className="border-t border-gray-300">
                <td className="py-2 font-semibold">Total</td>
                <td className="py-2 text-right font-mono font-bold">{formatCurrency(inv.amount, cur)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {!isRepair && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-3">Amount</h3>
          <table className="w-full text-sm">
            <tbody>
              {isInstallment && extra.plan && (
                <>
                  <tr><td className="py-1.5 text-gray-600">Plan</td><td className="py-1.5 text-right font-mono">{extra.plan.code}</td></tr>
                  <tr><td className="py-1.5 text-gray-600">Payment #</td><td className="py-1.5 text-right">{inv.snapshot?.payment_number ?? "—"}</td></tr>
                </>
              )}
              <tr className="border-t border-gray-300">
                <td className="py-2 font-semibold">Amount</td>
                <td className="py-2 text-right font-mono font-bold">{formatCurrency(inv.amount, cur)}</td>
              </tr>
              <tr><td className="py-1.5 text-gray-600">Paid</td><td className="py-1.5 text-right font-mono">{formatCurrency(inv.amount_paid, cur)}</td></tr>
              {Number(inv.balance) > 0 && (
                <tr><td className="py-1.5 text-gray-600">Balance</td><td className="py-1.5 text-right font-mono font-semibold">{formatCurrency(inv.balance, cur)}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Installment plan summary */}
      {isInstallment && extra.plan && extra.payments && (
        <div className="mt-6">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-700 border-b border-gray-200 pb-1 mb-3">Installment Summary</h3>
          <div className="grid grid-cols-2 gap-x-6 text-sm">
            <Row label="Down Payment" value={formatCurrency(extra.plan.down_payment, cur)} />
            <Row label="Financed" value={formatCurrency(extra.plan.financed_amount, cur)} />
            <Row label="Frequency" value={extra.plan.frequency} />
            <Row label="# Payments" value={extra.plan.num_installments} />
            <Row label="First Due" value={formatDate(extra.plan.first_due_date)} />
            <Row label="Last Due" value={formatDate(extra.payments[extra.payments.length - 1]?.due_date)} />
          </div>
          {(() => {
            const paid = extra.payments.reduce((s: number, p: any) => s + Number(p.amount_paid ?? 0), 0) + Number(extra.plan.down_payment);
            const remaining = Math.max(0, Number(extra.plan.total_price) - paid);
            return (
              <div className="mt-3 grid grid-cols-2 gap-x-6 text-sm">
                <Row label="Total Paid" value={formatCurrency(paid, cur)} />
                <Row label="Remaining" value={formatCurrency(remaining, cur)} />
              </div>
            );
          })()}
        </div>
      )}

      {/* Footer */}
      <div className="mt-8 border-t border-gray-300 pt-4 text-sm">
        <p className="text-center font-semibold">{settings.footer_message ?? "Thank you for your business!"}</p>
        {settings.terms && <p className="text-xs text-gray-500 text-center mt-1">{settings.terms}</p>}
      </div>

      <div className="grid grid-cols-2 gap-12 mt-10 text-sm">
        <div><div className="border-t border-gray-400 pt-1">Seller signature</div></div>
        <div><div className="border-t border-gray-400 pt-1">Buyer signature</div></div>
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
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between text-sm gap-4">
      <span className="text-gray-500">{label}</span>
      <span className="text-right">{String(value)}</span>
    </div>
  );
}
