import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { 
  ArrowLeft, DollarSign, AlertTriangle, FileText, ExternalLink,
  Shield, CheckCircle2, Phone, Mail, MapPin, Calendar, 
  Briefcase, Globe, MessageSquare 
} from "lucide-react";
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
  const [sale, setSale] = useState<any>(null);
  const [showFullCustomer, setShowFullCustomer] = useState(false);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    const { data: p } = await supabase
      .from("installment_plans")
      .select("*, customers(*), cars(*)")
      .eq("id", id!).maybeSingle();
    setPlan(p);

    if (p) {
      if (p.sale_id) {
        const { data: s } = await supabase
          .from("sales")
          .select("*")
          .eq("id", p.sale_id)
          .maybeSingle();
        setSale(s);
      }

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

  // Safe initials for Profile Avatar fallback
  const getInitials = (name?: string) => {
    if (!name) return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .map(n => n[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  if (!plan) return <AppLayout title="Installment"><div className="p-8">Loading…</div></AppLayout>;

  return (
    <AppLayout title={plan.code}>
      <div className="space-y-6 max-w-6xl">
        {/* Top Header Row with Back Button and Print Statement Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button size="icon" variant="ghost" onClick={() => navigate("/admin/installments")} className="hover:bg-white/5"><ArrowLeft className="w-4 h-4" /></Button>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">{plan.code}</h2>
              <p className="text-sm text-muted-foreground">
                {plan.customers?.full_name ?? "—"} · {plan.cars ? `${plan.cars.year} ${plan.cars.make} ${plan.cars.model}` : "—"}
              </p>
            </div>
          </div>
          <div>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="border-white/10 hover:bg-white/5 gap-1">
              <FileText className="w-4 h-4 text-electric" /> Payment Statement
            </Button>
          </div>
        </div>

        {totals.overdueDays > 0 && (
          <Card className="p-4 border-destructive/40 bg-destructive/5 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            <div className="text-sm"><strong>{totals.overdueDays} days overdue</strong> — Payment #{totals.upcoming?.payment_number} of {formatCurrency(totals.upcoming?.amount_due, cur)}</div>
          </Card>
        )}

        {/* Unified Side-by-Side Asset/Deal & Customer Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Combined Vehicle Spec & Sale Deal Card (2 Columns) */}
          <Card className="lg:col-span-2 p-6 glass-panel border-white/5 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute -right-24 -top-24 w-64 h-64 bg-electric/5 rounded-full blur-[80px] pointer-events-none" />
            <div className="space-y-6 relative z-10 w-full">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  🚗 Vehicle Specification & Deal Sheet
                </h3>
                <div className="flex gap-2">
                  {plan.cars?.id && (
                    <Button variant="outline" size="xs" className="border-white/10 hover:bg-white/5 text-[10px] text-electric px-2.5 py-1 h-7" asChild>
                      <Link to={`/admin/inventory/${plan.cars.id}`}>
                        <ExternalLink className="w-3.5 h-3.5 mr-1" /> View Vehicle
                      </Link>
                    </Button>
                  )}
                  {plan.sale_id && (
                    <Button variant="outline" size="xs" className="border-white/10 hover:bg-white/5 text-[10px] text-success px-2.5 py-1 h-7" asChild>
                      <Link to={`/admin/sales/${plan.sale_id}`}>
                        <ExternalLink className="w-3.5 h-3.5 mr-1" /> View Sale
                      </Link>
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Vehicle Specs */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Asset Specifications</h4>
                  {plan.cars ? (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div>
                        <span className="text-xs text-muted-foreground">Year / Make / Model</span>
                        <p className="font-semibold text-white mt-0.5">{plan.cars.year} {plan.cars.make} {plan.cars.model}</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">Stock ID</span>
                        <p className="font-mono font-semibold text-white mt-0.5">{plan.cars.code ?? "—"}</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">VIN</span>
                        <p className="font-mono font-semibold text-white mt-0.5 tracking-tight">{plan.cars.vin ?? "—"}</p>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground">Color / Mileage</span>
                        <p className="font-semibold text-white mt-0.5 capitalize">{plan.cars.color ?? "—"} · {plan.cars.mileage ? `${plan.cars.mileage.toLocaleString()} mi` : "0 mi"}</p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No asset linked to this plan.</p>
                  )}
                </div>

                {/* Deal Sheet */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Financial Agreement Terms</h4>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div>
                      <span className="text-xs text-muted-foreground">Negotiated Price</span>
                      <p className="font-mono font-semibold text-white mt-0.5">{formatCurrency(plan.total_price, cur)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Down Payment</span>
                      <p className="font-mono font-semibold text-emerald-400 mt-0.5">{formatCurrency(plan.down_payment, cur)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Financed Balance</span>
                      <p className="font-mono font-semibold text-amber-400 mt-0.5">{formatCurrency(plan.financed_amount, cur)}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Periodic Installment</span>
                      <p className="font-mono font-semibold text-electric mt-0.5">
                        {formatCurrency(payments[0]?.amount_due ?? (plan.financed_amount / plan.num_installments), cur)} / {plan.frequency ?? "monthly"}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Term Limit</span>
                      <p className="font-semibold text-white mt-0.5">{plan.num_installments} Installments</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">Agreement Status</span>
                      <p className="mt-0.5">
                        <Badge variant="outline" className="capitalize bg-electric/10 text-electric border-electric/30">
                          {plan.status ?? "Active"}
                        </Badge>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Customer CRM Card (1 Column) */}
          <Card className="p-6 glass-panel border-white/5 relative overflow-hidden flex flex-col justify-between">
            <div className="absolute -right-24 -top-24 w-64 h-64 bg-purple-500/5 rounded-full blur-[80px] pointer-events-none" />
            <div className="space-y-6 relative z-10 w-full">
              <div className="flex items-center justify-between border-b border-white/5 pb-3">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  👤 Customer & CRM Details
                </h3>
              </div>

              {plan.customers ? (
                !showFullCustomer ? (
                  /* Simple View */
                  <div className="space-y-5">
                    <div className="flex items-center gap-4">
                      {/* Avatar */}
                      <div className="w-16 h-16 rounded-full border-2 border-white/10 bg-white/5 overflow-hidden flex items-center justify-center shrink-0 shadow-xl">
                        {plan.customers.profile_picture_url ? (
                          <img src={plan.customers.profile_picture_url} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-tr from-electric/30 to-purple-500/30 flex items-center justify-center text-xl font-extrabold text-white">
                            {getInitials(plan.customers.full_name)}
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] bg-white/5 border border-white/5 px-2.5 py-0.5 rounded-full text-muted-foreground uppercase">{plan.customers.code ?? "REG-CST"}</span>
                        <h4 className="font-bold text-lg text-white leading-tight">{plan.customers.full_name}</h4>
                        <p className="text-xs text-muted-foreground">{plan.customers.email}</p>
                      </div>
                    </div>

                    <div className="space-y-2 text-sm pt-2">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Phone Number:</span>
                        <span className="text-white font-semibold">{plan.customers.phone ?? "—"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Street Address:</span>
                        <span className="text-white font-semibold break-words text-right max-w-[180px]">{plan.customers.address ?? "—"}</span>
                      </div>
                    </div>

                    <Button 
                      onClick={() => setShowFullCustomer(true)} 
                      className="w-full bg-electric/15 hover:bg-electric/25 border-transparent text-electric hover:text-white font-semibold py-2 rounded-lg transition-all"
                    >
                      View Customer
                    </Button>
                  </div>
                ) : (
                  /* Full CRM View Expanded Inline */
                  <div className="space-y-4">
                    {/* Top back/shrink button */}
                    <div className="flex justify-between items-center bg-white/[0.02] border border-white/5 rounded-lg p-2">
                      <span className="text-xs text-electric font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-success" /> Verified Buyer CRM
                      </span>
                      <Button size="xs" variant="ghost" className="h-7 text-xs text-muted-foreground hover:text-white hover:bg-white/5" onClick={() => setShowFullCustomer(false)}>
                        Shrink View
                      </Button>
                    </div>

                    {/* Verification Statement */}
                    <div className="p-3 rounded-lg border border-emerald-500/15 bg-emerald-500/5 text-xs text-emerald-400 font-medium leading-relaxed">
                      🛡️ <strong>Verification Statement:</strong> This is the verified customer who purchased this vehicle asset under this installment plan contract.
                    </div>

                    {/* Profile Header */}
                    <div className="flex items-center gap-3 border-b border-white/5 pb-3">
                      <div className="w-12 h-12 rounded-full border-2 border-white/10 bg-white/5 overflow-hidden flex items-center justify-center shrink-0 shadow-lg">
                        {plan.customers.profile_picture_url ? (
                          <img src={plan.customers.profile_picture_url} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-tr from-electric/30 to-purple-500/30 flex items-center justify-center text-lg font-bold text-white">
                            {getInitials(plan.customers.full_name)}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-bold text-sm text-white truncate">{plan.customers.full_name}</h4>
                        <p className="text-xs text-muted-foreground truncate">{plan.customers.email}</p>
                      </div>
                    </div>

                    {/* Tabs */}
                    <Tabs defaultValue="directory" className="space-y-3">
                      <TabsList className="w-full justify-start bg-white/5 border border-white/5 rounded-lg p-1">
                        <TabsTrigger value="directory" className="text-[10px] flex-1 py-1">👤 Contact</TabsTrigger>
                        <TabsTrigger value="kyc" className="text-[10px] flex-1 py-1">📂 KYC</TabsTrigger>
                        <TabsTrigger value="notes" className="text-[10px] flex-1 py-1">📝 Notes</TabsTrigger>
                      </TabsList>

                      <TabsContent value="directory" className="space-y-2">
                        <CustomerDetailField label="Phone Line" value={plan.customers.phone} isTel />
                        {plan.customers.whatsapp && (
                          <CustomerDetailField 
                            label="WhatsApp Line" 
                            value={plan.customers.whatsapp} 
                            href={`https://wa.me/${plan.customers.whatsapp.replace(/[^0-9]/g, "")}`} 
                          />
                        )}
                        <CustomerDetailField label="Street Address" value={plan.customers.address} />
                        {plan.customers.dob && <CustomerDetailField label="Date of Birth" value={plan.customers.dob} />}
                        {plan.customers.gender && <CustomerDetailField label="Gender" value={plan.customers.gender} />}
                        {plan.customers.nationality && <CustomerDetailField label="Nationality" value={plan.customers.nationality} />}
                        {plan.customers.occupation && <CustomerDetailField label="Occupation" value={plan.customers.occupation} />}
                        {plan.customers.preferred_contact_method && <CustomerDetailField label="Preferred Contact" value={plan.customers.preferred_contact_method} />}
                        {(plan.customers.emergency_contact_name || plan.customers.emergency_contact_phone) && (
                          <div className="p-3 rounded-lg bg-rose-500/5 border border-rose-500/10 space-y-1 mt-2">
                            <span className="text-[9px] font-bold text-rose-400 uppercase tracking-wider">Emergency Contact</span>
                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                              <div><p className="text-muted-foreground">Name</p><p className="font-semibold text-white">{plan.customers.emergency_contact_name || "—"}</p></div>
                              <div><p className="text-muted-foreground">Phone</p><p className="font-semibold text-white">{plan.customers.emergency_contact_phone || "—"}</p></div>
                            </div>
                          </div>
                        )}
                      </TabsContent>

                      <TabsContent value="kyc" className="space-y-2">
                        <CustomerDetailField label="ID Type/Number" value={plan.customers.id_number || plan.customers.national_id || "—"} />
                        {plan.customers.id_expiry_date && <CustomerDetailField label="ID Expiry Date" value={formatDate(plan.customers.id_expiry_date)} />}
                        
                        {plan.customers.driver_license_url && (
                          <a href={plan.customers.driver_license_url} target="_blank" rel="noreferrer" className="flex items-center justify-between p-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 transition-all text-xs font-semibold text-emerald-400">
                            <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Driver License</span>
                            <span className="text-[10px] text-muted-foreground">View Attachment →</span>
                          </a>
                        )}

                        {plan.customers.passport_url && (
                          <a href={plan.customers.passport_url} target="_blank" rel="noreferrer" className="flex items-center justify-between p-2 rounded-lg border border-blue-500/20 bg-blue-500/5 hover:bg-blue-500/10 transition-all text-xs font-semibold text-blue-400">
                            <span className="flex items-center gap-1.5"><Shield className="w-3.5 h-3.5" /> Passport / ID</span>
                            <span className="text-[10px] text-muted-foreground">View Attachment →</span>
                          </a>
                        )}

                        {Array.isArray(plan.customers.additional_images) && plan.customers.additional_images.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-white/5">
                            <p className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider">Supporting Identity Files</p>
                            <div className="grid grid-cols-4 gap-1.5">
                              {plan.customers.additional_images.map((img: string, idx: number) => (
                                <a key={idx} href={img} target="_blank" rel="noreferrer" className="rounded-lg overflow-hidden border border-white/10 hover:border-white/20 aspect-square block relative bg-white/5">
                                  <img src={img} alt={`doc-${idx}`} className="w-full h-full object-cover" />
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </TabsContent>

                      <TabsContent value="notes" className="space-y-2">
                        <div className="p-3 rounded-lg bg-white/[0.01] border border-white/5 text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap min-h-[80px]">
                          {plan.customers.notes || "No notes registered on this customer profile."}
                        </div>
                      </TabsContent>
                    </Tabs>
                  </div>
                )
              ) : (
                <p className="text-sm text-muted-foreground italic">No customer linked to this plan.</p>
              )}
            </div>
          </Card>
        </div>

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

function CustomerDetailField({ label, value, href, isTel }: { label: string; value?: string | null; href?: string; isTel?: boolean }) {
  if (!value) return null;
  const content = href ? (
    <a href={href} target="_blank" rel="noreferrer" className="text-xs font-semibold text-electric hover:underline flex items-center gap-1.5 min-w-0 truncate">
      {value} <ExternalLink className="w-3 h-3 shrink-0 text-electric/80" />
    </a>
  ) : isTel ? (
    <a href={`tel:${value}`} className="text-xs font-semibold text-electric hover:underline min-w-0 truncate">{value}</a>
  ) : (
    <span className="text-xs font-semibold text-white break-all text-right min-w-0 truncate">{value}</span>
  );

  return (
    <div className="flex justify-between items-center gap-4 py-1.5 border-b border-white/[0.02] last:border-0 min-w-0">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      {content}
    </div>
  );
}
