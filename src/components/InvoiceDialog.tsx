import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Printer, Download, Share2, Loader2, Copy, Car, User, Mail, 
  Phone, MapPin, Calendar, FileText, CheckCircle, AlertTriangle, 
  HelpCircle, QrCode, Award, ShieldCheck, DollarSign
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  invoiceId?: string | null;
}

const TYPE_TITLE: Record<string, string> = {
  sale: "Sale Invoice",
  installment: "Installment Receipt",
  repair: "Repair Invoice",
  service: "Service Invoice",
  proforma: "Proforma Invoice",
};

type InvoiceTemplate = "luxury" | "minimal" | "corporate" | "dark";

export function InvoiceDialog({ open, onOpenChange, invoiceId }: Props) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [inv, setInv] = useState<any>(null);
  const [settings, setSettings] = useState<any>({});
  const [extra, setExtra] = useState<any>({}); // sale, plan, repair, payments
  const [template, setTemplate] = useState<InvoiceTemplate>("luxury");
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Read template setting from localStorage if available
    const saved = localStorage.getItem("dealership_invoice_template");
    if (saved) setTemplate(saved as InvoiceTemplate);
  }, []);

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
      // Try to find repair linked to this car/invoice
      if (i?.car_id && i?.type === "repair") {
        const { data } = await supabase
          .from("repairs")
          .select("*")
          .eq("car_id", i.car_id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        ex.repair = data;
      }
      setExtra(ex);
      setLoading(false);
    })();
  }, [open, invoiceId]);

  const handleTemplateChange = (val: InvoiceTemplate) => {
    setTemplate(val);
    localStorage.setItem("dealership_invoice_template", val);
  };

  function handlePrint() {
    const node = printRef.current;
    if (!node) return;
    const w = window.open("", "_blank", "width=900,height=1200");
    if (!w) return toast.error("Pop-up blocked. Allow pop-ups to print.");

    // Extract all styles
    const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((n) => n.outerHTML)
      .join("\n");

    // Force standard colors for printing to look crisp
    const forceLightCSS = template === "dark" ? `
      /* Adapt dark theme for perfect contrast white paper print */
      body { background: #ffffff !important; color: #000000 !important; }
      .invoice-container { background: #ffffff !important; color: #000000 !important; border: none !important; box-shadow: none !important; }
      .text-white { color: #000000 !important; }
      .text-gray-400 { color: #4b5563 !important; }
      .bg-white\\/\\[0\\.02\\] { background: #f9fafb !important; }
      .border-white\\/5 { border-color: #e5e7eb !important; }
      .border-white\\/10 { border-color: #d1d5db !important; }
      .glass-card { background: #ffffff !important; border: 1px solid #e5e7eb !important; }
    ` : "";

    w.document.write(`<!doctype html><html><head><title>${inv?.code ?? "Invoice"}</title>${styles}
      <style>
        @page { size: A4; margin: 10mm; }
        body { background: #fff!important; color: #000!important; font-family: ui-sans-serif, system-ui, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .no-print { display: none !important; }
        ${forceLightCSS}
      </style>
      </head><body>${node.outerHTML}</body></html>`);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  }

  function shareWhatsApp() {
    if (!inv) return;
    const text = `🧾 ${inv.code} — ${settings.business_name ?? "Dealership"}\nAmount: ${formatCurrency(inv.amount, inv.currency)}\nDate: ${formatDate(inv.issued_at)}`;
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
      <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto p-0 bg-zinc-950/95 border-zinc-800 text-white rounded-xl shadow-2xl">
        <DialogHeader className="p-5 border-b border-zinc-800 bg-zinc-900/60 sticky top-0 z-50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <DialogTitle className="text-lg font-bold flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-electric/10 text-electric border border-electric/25">
              <FileText className="w-4.5 h-4.5" />
            </span>
            <span>{inv ? `${TYPE_TITLE[inv.type]} · ${inv.code}` : "Invoice Details"}</span>
          </DialogTitle>
          
          <div className="flex flex-wrap items-center gap-3 no-print md:mr-8">
            <div className="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1">
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Style:</span>
              <Select value={template} onValueChange={handleTemplateChange}>
                <SelectTrigger className="h-7 w-[130px] text-xs bg-transparent border-0 focus:ring-0 p-0 text-white font-medium">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                  <SelectItem value="luxury" className="focus:bg-electric/20 focus:text-white text-xs">✨ Luxury Modern</SelectItem>
                  <SelectItem value="minimal" className="focus:bg-electric/20 focus:text-white text-xs">🌿 Minimal Clean</SelectItem>
                  <SelectItem value="corporate" className="focus:bg-electric/20 focus:text-white text-xs">💼 Corporate Finance</SelectItem>
                  <SelectItem value="dark" className="focus:bg-electric/20 focus:text-white text-xs">🌙 Dark Premium</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button size="xs" variant="outline" className="border-zinc-800 hover:bg-zinc-800 text-xs" onClick={handlePrint}>
              <Printer className="w-3.5 h-3.5 mr-1 text-electric" /> Print
            </Button>
            <Button size="xs" variant="outline" className="border-zinc-800 hover:bg-zinc-800 text-xs" onClick={handlePrint}>
              <Download className="w-3.5 h-3.5 mr-1 text-success" /> PDF
            </Button>
            <Button size="xs" variant="outline" className="border-zinc-800 hover:bg-zinc-800 text-xs" onClick={shareWhatsApp}>
              <Share2 className="w-3.5 h-3.5 mr-1 text-purple-400" /> WhatsApp
            </Button>
            <Button size="xs" variant="outline" className="border-zinc-800 hover:bg-zinc-800 text-xs" onClick={duplicate}>
              <Copy className="w-3.5 h-3.5 mr-1 text-amber-400" /> Copy
            </Button>
          </div>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin text-electric mb-2" />
            <p className="text-sm">Fetching document layers…</p>
          </div>
        ) : !inv ? (
          <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-2">
            <AlertTriangle className="w-8 h-8 text-destructive" />
            <p>Invoice document could not be located in server inventory.</p>
          </div>
        ) : (
          <div ref={printRef} className="w-full">
            <InvoiceBody inv={inv} settings={settings} extra={extra} template={template} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InvoiceBody({ inv, settings, extra, template }: { inv: any; settings: any; extra: any; template: InvoiceTemplate }) {
  const cust = inv.customers ?? {};
  const car = inv.cars ?? {};
  const cur = inv.currency || "USD";
  const isInstallment = inv.type === "installment";
  const isRepair = inv.type === "repair";
  const isProforma = inv.type === "proforma";

  const totalPaid = Number(inv.amount_paid ?? 0);
  const remainingBalance = Number(inv.balance ?? 0);
  const isPaid = inv.status === "paid";

  // Verification url for QR Code
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&color=000&bgcolor=fff&data=${encodeURIComponent(
    window.location.origin + `/admin/invoices?code=${inv.code}`
  )}`;

  // Simulation of a professional Code 128 barcode
  const barcodeValue = inv.code ? inv.code.replace(/[^A-Za-z0-9]/g, "") : "INV0000";

  // Dynamic template classes
  const stylesMap: Record<InvoiceTemplate, {
    container: string;
    card: string;
    headerBg: string;
    accentText: string;
    accentBorder: string;
    tableHeaderBg: string;
    badge: string;
  }> = {
    luxury: {
      container: "bg-white text-zinc-900 p-8 md:p-12 relative overflow-hidden font-sans",
      card: "bg-zinc-50 border border-zinc-200/80 rounded-xl p-5 shadow-sm",
      headerBg: "border-b border-zinc-200 pb-6 mb-8",
      accentText: "text-amber-600 font-semibold",
      accentBorder: "border-amber-600",
      tableHeaderBg: "bg-zinc-100 text-zinc-800 font-bold",
      badge: isPaid ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"
    },
    minimal: {
      container: "bg-white text-zinc-900 p-8 md:p-12 font-sans tracking-tight",
      card: "bg-white border-b border-zinc-200 py-4 rounded-none",
      headerBg: "border-b-2 border-zinc-900 pb-4 mb-6",
      accentText: "text-zinc-900 font-bold",
      accentBorder: "border-zinc-900",
      tableHeaderBg: "bg-transparent text-zinc-900 border-b border-zinc-900 font-bold",
      badge: "bg-transparent text-zinc-900 border-zinc-900 font-bold"
    },
    corporate: {
      container: "bg-slate-50 text-slate-900 p-8 md:p-12 font-serif",
      card: "bg-white border border-slate-200 rounded-lg p-5 shadow-sm",
      headerBg: "border-b border-slate-300 pb-6 mb-8",
      accentText: "text-blue-800 font-semibold",
      accentBorder: "border-blue-800",
      tableHeaderBg: "bg-slate-900 text-white font-bold",
      badge: isPaid ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-amber-50 text-amber-700 border-amber-200"
    },
    dark: {
      container: "bg-zinc-950 text-zinc-100 p-8 md:p-12 relative overflow-hidden font-sans border-t-4 border-electric",
      card: "bg-zinc-900/60 backdrop-blur-md border border-zinc-800 rounded-xl p-5 shadow-xl",
      headerBg: "border-b border-zinc-800 pb-6 mb-8",
      accentText: "text-electric font-semibold",
      accentBorder: "border-electric",
      tableHeaderBg: "bg-zinc-900 text-zinc-200 font-bold",
      badge: isPaid ? "bg-emerald-950/50 text-emerald-400 border-emerald-800/60" : "bg-rose-950/50 text-rose-400 border-rose-800/60"
    }
  };

  const currentStyle = stylesMap[template];

  return (
    <div className={`${currentStyle.container} invoice-container relative`}>
      {/* Dynamic watermarked logo in backdrop */}
      {settings.logo_url && (
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.02] pointer-events-none select-none z-0">
          <img src={settings.logo_url} alt="watermark" className="w-[80%] max-w-[500px] aspect-square object-contain" />
        </div>
      )}

      {/* Decorative accent top bar for luxury/dark templates */}
      {template === "luxury" && <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-600" />}

      {/* Brand Header */}
      <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10 ${currentStyle.headerBg}`}>
        <div className="flex items-center gap-4">
          {settings.logo_url ? (
            <img src={settings.logo_url} alt="dealership logo" className="w-16 h-16 object-contain rounded-xl border border-zinc-200 bg-white p-1" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-gradient-to-tr from-amber-600 to-yellow-500 flex items-center justify-center text-white font-extrabold text-xl">
              M42
            </div>
          )}
          <div>
            <h1 className="text-2xl font-black tracking-tight uppercase">{settings.business_name ?? "M42 Dealership"}</h1>
            <p className="text-xs text-muted-foreground font-mono mt-0.5">EXCLUSIVE AUTOMOTIVE PORTFOLIO</p>
          </div>
        </div>

        <div className="text-left md:text-right space-y-1">
          <div className="text-[10px] tracking-widest uppercase text-muted-foreground font-bold">{TYPE_TITLE[inv.type]}</div>
          <div className="text-2xl font-black font-mono tracking-tight">{inv.code}</div>
          <div className="flex flex-wrap items-center md:justify-end gap-2 mt-1">
            <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border uppercase tracking-wider ${currentStyle.badge}`}>
              {isPaid ? <CheckCircle className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {inv.status}
            </span>
          </div>
        </div>
      </div>

      {/* Dealership & Invoice Details Info Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 relative z-10">
        <div className="space-y-1.5">
          <h4 className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">Dealership Office</h4>
          <div className="text-xs space-y-1">
            <p className="font-bold">{settings.business_name ?? "M42 Motors Office"}</p>
            {settings.address && <p className="text-muted-foreground flex items-start gap-1"><MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {settings.address}</p>}
            {settings.phone && <p className="text-muted-foreground flex items-center gap-1"><Phone className="w-3.5 h-3.5 shrink-0" /> {settings.phone}</p>}
            {settings.email && <p className="text-muted-foreground flex items-center gap-1"><Mail className="w-3.5 h-3.5 shrink-0" /> {settings.email}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">Buyer Details</h4>
          <div className="text-xs space-y-1">
            <p className="font-bold flex items-center gap-1.5">
              {cust.full_name ?? "Walk-in Guest"} 
              {cust.code && <span className="font-mono text-[9px] bg-zinc-200/50 dark:bg-zinc-800 text-muted-foreground px-1.5 py-0.2 rounded">{cust.code}</span>}
            </p>
            {cust.address && <p className="text-muted-foreground flex items-start gap-1"><MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {cust.address}</p>}
            {cust.phone && <p className="text-muted-foreground flex items-center gap-1"><Phone className="w-3.5 h-3.5 shrink-0" /> {cust.phone}</p>}
            {cust.email && <p className="text-muted-foreground flex items-center gap-1"><Mail className="w-3.5 h-3.5 shrink-0" /> {cust.email}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <h4 className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">Agreement Timeline</h4>
          <div className="text-xs space-y-1.5 font-mono">
            <div className="flex justify-between border-b border-zinc-200/50 dark:border-zinc-800/50 pb-1">
              <span className="text-muted-foreground">Issued Date</span>
              <span className="font-bold">{formatDate(inv.issued_at)}</span>
            </div>
            {inv.due_date && (
              <div className="flex justify-between border-b border-zinc-200/50 dark:border-zinc-800/50 pb-1">
                <span className="text-muted-foreground">Maturity Due</span>
                <span className="font-bold">{formatDate(inv.due_date)}</span>
              </div>
            )}
            {inv.sale_id && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sale Ref</span>
                <span className="font-bold">{inv.sale_id.slice(0, 8).toUpperCase()}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Vehicle Block Card (if present) */}
      {car?.id && (
        <div className={`${currentStyle.card} mb-8 relative z-10`}>
          <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3 mb-4">
            <Car className="w-5 h-5 text-amber-500 shrink-0" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Secured Vehicle Assets</h3>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="text-muted-foreground text-[10px] uppercase font-semibold">Make & Model</p>
              <p className="font-bold text-sm mt-0.5">{car.year} {car.make} {car.model}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px] uppercase font-semibold">Stock Number</p>
              <p className="font-mono font-bold mt-0.5">{car.code ?? "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px] uppercase font-semibold">VIN Identification</p>
              <p className="font-mono font-bold mt-0.5 tracking-tight">{car.vin ?? "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px] uppercase font-semibold">Attributes</p>
              <p className="font-bold mt-0.5 capitalize">{car.color ?? "—"} · {car.mileage ? `${car.mileage.toLocaleString()} mi` : "0 mi"}</p>
            </div>
          </div>
        </div>
      )}

      {/* Transaction & Settlement Table */}
      <div className="mb-8 relative z-10">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className={currentStyle.tableHeaderBg}>
              <th className="p-3 text-xs uppercase tracking-wider rounded-l-lg">Item / Transaction Layer</th>
              <th className="p-3 text-xs uppercase tracking-wider text-right rounded-r-lg">Negotiated Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
            {isRepair && extra.repair ? (
              <>
                <tr>
                  <td className="p-4">
                    <p className="font-bold">Parts & Hardware Logistics</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{extra.repair.parts_used || "Standard replacement parts"}</p>
                  </td>
                  <td className="p-4 text-right font-mono font-semibold">{formatCurrency(extra.repair.parts_cost ?? 0, cur)}</td>
                </tr>
                <tr>
                  <td className="p-4">
                    <p className="font-bold">Qualified Technical Labor</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Assigned Technician: {extra.repair.mechanic_name || "Dealership Mechanic"}</p>
                  </td>
                  <td className="p-4 text-right font-mono font-semibold">{formatCurrency(extra.repair.labor_cost ?? 0, cur)}</td>
                </tr>
              </>
            ) : (
              <tr>
                <td className="p-4">
                  <p className="font-bold uppercase">{TYPE_TITLE[inv.type]}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {isInstallment && extra.plan ? `Installment Payment Plan #${inv.snapshot?.payment_number ?? "1"} for code ${extra.plan.code}` : `Dealership acquisition agreement.`}
                  </p>
                </td>
                <td className="p-4 text-right font-mono font-semibold">{formatCurrency(inv.amount, cur)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Financial Settlement & Down Payments */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8 relative z-10">
        {/* Verification Area */}
        <div className="space-y-4 flex flex-col justify-between">
          <div className="flex gap-4 items-center bg-zinc-100/50 dark:bg-zinc-900/40 p-4 rounded-xl border border-zinc-200/50 dark:border-zinc-800/60">
            <img src={qrUrl} alt="QR Code Verification" className="w-16 h-16 rounded border border-white" />
            <div>
              <p className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">Secured Verification</p>
              <h4 className="text-xs font-bold mt-0.5">Scannable Invoice Code</h4>
              <p className="text-[10px] text-muted-foreground mt-0.5">Verify the authenticity of this legal documentation safely.</p>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 font-mono text-[9px] text-muted-foreground">
            {/* Barcode line simulation */}
            <div className="flex items-center gap-0.5 h-8 w-44 bg-zinc-900/10 dark:bg-zinc-100/15 p-1 rounded">
              {Array.from({ length: 24 }).map((_, idx) => (
                <div 
                  key={idx} 
                  className="h-full bg-zinc-950 dark:bg-zinc-100" 
                  style={{ width: `${(idx % 3 === 0 ? 3 : idx % 2 === 0 ? 1 : 2)}px` }} 
                />
              ))}
            </div>
            <p className="tracking-widest">*{barcodeValue}*</p>
          </div>
        </div>

        {/* Totals Section */}
        <div className="space-y-2.5 text-xs font-mono">
          <div className="flex justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
            <span className="text-muted-foreground">Gross Amount</span>
            <span className="font-bold">{formatCurrency(inv.amount, cur)}</span>
          </div>
          <div className="flex justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
            <span className="text-muted-foreground">Paid Settlement</span>
            <span className="font-bold text-success">{formatCurrency(totalPaid, cur)}</span>
          </div>
          <div className="flex justify-between border-b-2 border-zinc-900 dark:border-zinc-100 pb-2">
            <span className="text-muted-foreground">Maturity Balance</span>
            <span className="font-bold text-destructive">{formatCurrency(remainingBalance, cur)}</span>
          </div>
          <div className="flex justify-between items-center pt-2">
            <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Grand Total</span>
            <span className="text-xl font-black text-white bg-zinc-900 dark:bg-white dark:text-zinc-990 px-3.5 py-1 rounded-lg font-mono">
              {formatCurrency(inv.amount, cur)}
            </span>
          </div>
        </div>
      </div>

      {/* Corporate Finance Installment Summaries */}
      {isInstallment && extra.plan && extra.payments && (
        <div className={`${currentStyle.card} mb-8 relative z-10`}>
          <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2.5 mb-3">
            <Award className="w-5 h-5 text-amber-500 shrink-0" />
            <h4 className="text-xs font-bold uppercase tracking-wider">Installment Contract Plan Overview</h4>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div>
              <p className="text-muted-foreground text-[10px]">Down Payment</p>
              <p className="font-bold">{formatCurrency(extra.plan.down_payment, cur)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px]">Financed Value</p>
              <p className="font-bold">{formatCurrency(extra.plan.financed_amount, cur)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px]">Maturity Term</p>
              <p className="font-bold capitalize">{extra.plan.num_installments} x {extra.plan.frequency}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-[10px]">Contract Code</p>
              <p className="font-bold">{extra.plan.code}</p>
            </div>
          </div>
        </div>
      )}

      {/* Signature Verification Layers */}
      <div className="grid grid-cols-2 gap-12 mt-12 pt-8 border-t border-zinc-200 dark:border-zinc-800 text-xs relative z-10">
        <div className="space-y-4">
          <div className="h-10 flex items-end justify-center font-mono italic text-muted-foreground">Authorized Signature</div>
          <div className="border-t border-zinc-400 dark:border-zinc-800 pt-2 text-center text-[10px] uppercase font-bold text-muted-foreground tracking-wider">For Dealership Operations</div>
        </div>
        <div className="space-y-4">
          <div className="h-10 flex items-end justify-center font-mono italic text-muted-foreground">{cust.full_name || ""}</div>
          <div className="border-t border-zinc-400 dark:border-zinc-800 pt-2 text-center text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Customer / Buyer Acceptance</div>
        </div>
      </div>

      {/* Terms & Footer Area */}
      <div className="mt-12 pt-6 border-t border-zinc-200 dark:border-zinc-800 text-[10px] text-center text-muted-foreground space-y-1 relative z-10">
        <p className="font-bold uppercase tracking-wider">{settings.footer_message ?? "Thank you for selecting our premium automotive assets."}</p>
        <p className="max-w-2xl mx-auto leading-relaxed">{settings.terms ?? "All vehicles sold under active dealership warranty layers. Financed assets require consistent monthly payments per contract agreement details."}</p>
      </div>
    </div>
  );
}
