import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  User, Phone, Mail, MapPin, Calendar, FileText, DollarSign, Car, 
  Award, Shield, AlertTriangle, ShieldCheck, MessageSquare, Briefcase, 
  Globe, Info, Clock, CheckCircle, ChevronRight, Notebook
} from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  customerId: string;
  planId?: string; // Optional: connects specific purchase details
}

export function CustomerOverviewDialog({ open, onOpenChange, customerId, planId }: Props) {
  const [customer, setCustomer] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [payments, setPayments] = useState<any[]>([]);
  const [sale, setSale] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open || !customerId) return;
    (async () => {
      setLoading(true);
      try {
        // Fetch Customer
        const { data: cust } = await supabase
          .from("customers")
          .select("*")
          .eq("id", customerId)
          .maybeSingle();
        setCustomer(cust);

        // Fetch connected plan if ID provided, or try to get first active plan for this customer
        let activePlan = null;
        if (planId) {
          const { data: p } = await supabase
            .from("installment_plans")
            .select("*, cars(*)")
            .eq("id", planId)
            .maybeSingle();
          activePlan = p;
        } else {
          const { data: p } = await supabase
            .from("installment_plans")
            .select("*, cars(*)")
            .eq("customer_id", customerId)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          activePlan = p;
        }
        setPlan(activePlan);

        if (activePlan) {
          // Fetch connected plan payments
          const { data: pays } = await supabase
            .from("installment_payments")
            .select("*")
            .eq("plan_id", activePlan.id)
            .order("payment_number");
          setPayments(pays ?? []);

          // Fetch sale details
          if (activePlan.sale_id) {
            const { data: s } = await supabase
              .from("sales")
              .select("*")
              .eq("id", activePlan.sale_id)
              .maybeSingle();
            setSale(s);
          }
        }
      } catch (err) {
        console.error("Error loading Customer overview details:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [open, customerId, planId]);

  if (!open) return null;

  // Safe initials for Profile Avatar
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

  // Payment statistics
  const paymentStats = (() => {
    if (!plan) return { paid: 0, remaining: 0, percent: 0, overdue: 0 };
    const paidSum = payments.reduce((sum, p) => sum + Number(p.amount_paid ?? 0), 0) + Number(plan.down_payment ?? 0);
    const total = Number(plan.total_price ?? 0);
    const remaining = Math.max(0, total - paidSum);
    const percent = total > 0 ? Math.round((paidSum / total) * 100) : 0;
    
    const today = new Date().toISOString().slice(0, 10);
    const overdueCount = payments.filter((p) => p.status !== "paid" && p.due_date < today).length;
    
    return { paid: paidSum, remaining, percent, overdue: overdueCount };
  })();

  const tags = Array.isArray(customer?.custom_tags) ? customer.custom_tags : [];
  const additionalImages = Array.isArray(customer?.additional_images) ? customer.additional_images : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto bg-zinc-950/95 border-zinc-800 text-white rounded-xl shadow-2xl p-0">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
            <Clock className="w-8 h-8 animate-spin text-electric mb-2" />
            <p className="text-sm">Assembling customer CRM record…</p>
          </div>
        ) : !customer ? (
          <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-2">
            <AlertTriangle className="w-8 h-8 text-destructive" />
            <p>Customer CRM profile not found.</p>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Header Info Area */}
            <div className="p-6 border-b border-zinc-800 bg-gradient-to-r from-electric/10 via-white/[0.01] to-transparent relative overflow-hidden">
              <div className="absolute -right-32 -top-32 w-80 h-80 bg-electric/15 rounded-full blur-[100px] pointer-events-none" />
              
              <div className="flex flex-col md:flex-row items-center md:items-start gap-5 relative z-10">
                {/* Profile Picture */}
                <div className="w-20 h-20 rounded-full border-4 border-zinc-800 bg-zinc-900 flex items-center justify-center shrink-0 overflow-hidden shadow-xl">
                  {customer.profile_picture_url ? (
                    <img 
                      src={customer.profile_picture_url} 
                      alt={customer.full_name} 
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-electric/30 to-purple-500/30 flex items-center justify-center text-2xl font-extrabold text-white">
                      {getInitials(customer.full_name)}
                    </div>
                  )}
                </div>

                {/* Identity & Nav Links */}
                <div className="flex-1 text-center md:text-left space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5">
                    <span className="font-mono text-[10px] tracking-wider text-muted-foreground bg-zinc-900 border border-zinc-800 px-2 py-0.5 rounded-full uppercase">
                      {customer.code ?? "REG-CST"}
                    </span>
                    {tags.map((t: string) => (
                      <Badge key={t} className="bg-electric/15 border-transparent text-electric hover:bg-electric/15 font-semibold text-[9px] uppercase tracking-wider">{t}</Badge>
                    ))}
                  </div>
                  
                  <h2 className="text-2xl font-extrabold tracking-tight text-white">{customer.full_name}</h2>
                  
                  <div className="text-xs text-muted-foreground flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1">
                    <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-zinc-500" /> Joined {formatDate(customer.created_at)}</span>
                    {plan && (
                      <span className="flex items-center gap-1 text-electric font-semibold"><CheckCircle className="w-3.5 h-3.5" /> Buyer of {plan.cars?.year} {plan.cars?.make}</span>
                    )}
                  </div>
                </div>

                {/* Quick platform navigation */}
                <div className="flex flex-col sm:flex-row gap-2 shrink-0 w-full md:w-auto border-t border-zinc-800 md:border-0 pt-4 md:pt-0">
                  {plan?.cars?.id && (
                    <Button asChild variant="outline" size="xs" className="border-zinc-800 bg-zinc-900 text-xs hover:bg-zinc-800 hover:text-white">
                      <Link to={`/admin/inventory/${plan.cars.id}`}>
                        <Car className="w-3 h-3 mr-1 text-amber-400" /> View Vehicle
                      </Link>
                    </Button>
                  )}
                  {plan?.sale_id && (
                    <Button asChild variant="outline" size="xs" className="border-zinc-800 bg-zinc-900 text-xs hover:bg-zinc-800 hover:text-white">
                      <Link to={`/admin/sales/${plan.sale_id}`}>
                        <FileText className="w-3 h-3 mr-1 text-success" /> View Sale
                      </Link>
                    </Button>
                  )}
                  <Button asChild variant="outline" size="xs" className="border-zinc-800 bg-zinc-900 text-xs hover:bg-zinc-800 hover:text-white">
                    <Link to={`/admin/customers/${customer.id}`}>
                      <User className="w-3 h-3 mr-1 text-electric" /> Full CRM Profile
                    </Link>
                  </Button>
                </div>
              </div>
            </div>

            {/* Structured Tabs Content */}
            <div className="p-6">
              <Tabs defaultValue="profile" className="space-y-6">
                <TabsList className="w-full justify-start bg-zinc-900/60 border border-zinc-800 rounded-lg p-1">
                  <TabsTrigger value="profile" className="text-xs focus:bg-electric/25">👤 Profile</TabsTrigger>
                  <TabsTrigger value="vehicle" className="text-xs focus:bg-electric/25">🚗 Purchased Vehicle</TabsTrigger>
                  <TabsTrigger value="payments" className="text-xs focus:bg-electric/25">💰 Payments</TabsTrigger>
                  <TabsTrigger value="documents" className="text-xs focus:bg-electric/25">📂 Documents</TabsTrigger>
                  <TabsTrigger value="notes" className="text-xs focus:bg-electric/25">📝 Notes</TabsTrigger>
                </TabsList>

                {/* 1. Profile Tab */}
                <TabsContent value="profile" className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="p-5 bg-zinc-900/40 border-zinc-800 space-y-4">
                      <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase border-b border-zinc-800 pb-2">Directory Details</h3>
                      
                      <div className="space-y-3">
                        <ProfileField icon={Phone} label="Phone Number" value={customer.phone} isTel />
                        <ProfileField icon={MessageSquare} label="WhatsApp Number" value={customer.whatsapp} isTel />
                        <ProfileField icon={Mail} label="Email Address" value={customer.email} isMail />
                        <ProfileField icon={MapPin} label="Street Address" value={customer.address} />
                      </div>
                    </Card>

                    <Card className="p-5 bg-zinc-900/40 border-zinc-800 space-y-4">
                      <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase border-b border-zinc-800 pb-2">Personal & Demographics</h3>
                      
                      <div className="space-y-3">
                        <ProfileField icon={Calendar} label="Date of Birth" value={customer.dob} />
                        <ProfileField icon={User} label="Gender" value={customer.gender} />
                        <ProfileField icon={Globe} label="Nationality" value={customer.nationality} />
                        <ProfileField icon={Briefcase} label="Occupation" value={customer.occupation} />
                      </div>
                    </Card>
                  </div>

                  {(customer.emergency_contact_name || customer.emergency_contact_phone) && (
                    <Card className="p-4 bg-zinc-900/40 border-zinc-800">
                      <h4 className="text-[10px] font-black uppercase text-rose-400 tracking-wider mb-2">Emergency Contact Information</h4>
                      <div className="grid grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="text-muted-foreground">Contact Name:</span>
                          <p className="font-bold text-white mt-0.5">{customer.emergency_contact_name || "—"}</p>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Phone Link:</span>
                          <a href={`tel:${customer.emergency_contact_phone}`} className="block font-bold text-electric hover:underline mt-0.5">
                            {customer.emergency_contact_phone || "—"}
                          </a>
                        </div>
                      </div>
                    </Card>
                  )}
                </TabsContent>

                {/* 2. Purchased Vehicle Tab */}
                <TabsContent value="vehicle" className="space-y-6">
                  {plan ? (
                    <div className="space-y-6">
                      <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 text-xs text-emerald-400 font-medium">
                        🛡️ <strong>Verification Statement:</strong> This is the verified customer who purchased this vehicle asset under invoice agreement {plan.code}.
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Car Spec details */}
                        <Card className="p-5 bg-zinc-900/40 border-zinc-800 space-y-4">
                          <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase border-b border-zinc-800 pb-2">Vehicle Specification</h3>
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-bold">Vehicle Model</span>
                              <p className="font-bold text-white mt-0.5">{plan.cars?.year} {plan.cars?.make} {plan.cars?.model}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-bold">Stock ID</span>
                              <p className="font-mono font-bold mt-0.5 text-white">{plan.cars?.code ?? "—"}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-bold">VIN</span>
                              <p className="font-mono font-bold mt-0.5 text-white tracking-tight">{plan.cars?.vin ?? "—"}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-bold">Details</span>
                              <p className="font-bold mt-0.5 text-white capitalize">{plan.cars?.color ?? "—"} · {plan.cars?.mileage ? `${plan.cars.mileage.toLocaleString()} mi` : "0 mi"}</p>
                            </div>
                          </div>
                        </Card>

                        {/* Financial stats of specific vehicle purchase */}
                        <Card className="p-5 bg-zinc-900/40 border-zinc-800 space-y-4">
                          <h3 className="text-xs font-black tracking-widest text-muted-foreground uppercase border-b border-zinc-800 pb-2">Purchase Deal Sheet</h3>
                          <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Negotiated Price</span>
                              <p className="font-bold text-white mt-0.5">{formatCurrency(plan.total_price, plan.currency)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Down Payment</span>
                              <p className="font-bold text-emerald-400 mt-0.5">{formatCurrency(plan.down_payment, plan.currency)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Outstanding Financed</span>
                              <p className="font-bold text-amber-400 mt-0.5">{formatCurrency(plan.financed_amount, plan.currency)}</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Periodic Payment</span>
                              <p className="font-bold text-electric mt-0.5">
                                {formatCurrency(payments[0]?.amount_due ?? 0, plan.currency)} / {plan.frequency}
                              </p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Term Duration</span>
                              <p className="font-sans font-bold mt-0.5 text-white">{plan.num_installments} Months</p>
                            </div>
                            <div>
                              <span className="text-muted-foreground text-[10px] uppercase font-sans font-bold">Sale Agreement Ref</span>
                              <p className="font-bold mt-0.5 text-white">{sale?.code ?? plan.sale_id?.slice(0, 8).toUpperCase() ?? "—"}</p>
                            </div>
                          </div>
                        </Card>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-muted-foreground flex flex-col items-center gap-2">
                      <Car className="w-8 h-8 text-zinc-600" />
                      <p>No vehicle purchase agreement records exist for this customer yet.</p>
                    </div>
                  )}
                </TabsContent>

                {/* 3. Payments Tab */}
                <TabsContent value="payments" className="space-y-6">
                  {plan ? (
                    <div className="space-y-6">
                      {/* Payment progress */}
                      <Card className="p-5 bg-zinc-900/40 border-zinc-800 space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-muted-foreground uppercase font-bold">Total Contract Repayment Progress</span>
                          <span className="font-mono font-bold text-electric">{paymentStats.percent}% Paid</span>
                        </div>
                        
                        <div className="w-full bg-zinc-800 h-2.5 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-electric to-success rounded-full transition-all duration-500" style={{ width: `${paymentStats.percent}%` }} />
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs text-center pt-2 font-mono border-t border-zinc-800">
                          <div>
                            <span className="text-[10px] text-muted-foreground uppercase font-sans">Collected</span>
                            <p className="font-bold text-success mt-0.5">{formatCurrency(paymentStats.paid, plan.currency)}</p>
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground uppercase font-sans">Remaining</span>
                            <p className="font-bold text-amber-500 mt-0.5">{formatCurrency(paymentStats.remaining, plan.currency)}</p>
                          </div>
                          <div>
                            <span className="text-[10px] text-muted-foreground uppercase font-sans">Overdue Count</span>
                            <p className={`font-bold mt-0.5 ${paymentStats.overdue > 0 ? "text-rose-500" : "text-zinc-400"}`}>
                              {paymentStats.overdue} Payments
                            </p>
                          </div>
                        </div>
                      </Card>

                      {/* Payment Schedule History List */}
                      <Card className="bg-zinc-900/40 border-zinc-800 overflow-hidden">
                        <div className="p-4 border-b border-zinc-800 flex justify-between items-center">
                          <h4 className="text-xs font-bold uppercase tracking-wider">Scheduled Payment History</h4>
                          <span className="text-[10px] text-muted-foreground font-mono">TERM LIMIT: {payments.length} STAGES</span>
                        </div>

                        <div className="max-h-[300px] overflow-y-auto text-xs divide-y divide-zinc-800">
                          {payments.map((p) => {
                            const isPaid = p.status === "paid";
                            return (
                              <div key={p.id} className="p-3 flex justify-between items-center hover:bg-zinc-900/80 transition-colors">
                                <div className="space-y-0.5">
                                  <p className="font-bold text-white">Payment #{p.payment_number}</p>
                                  <p className="text-[10px] text-muted-foreground">Due Date: {formatDate(p.due_date)}</p>
                                </div>

                                <div className="flex items-center gap-4">
                                  <div className="text-right font-mono">
                                    <p className="font-bold text-white">{formatCurrency(p.amount_due, plan.currency)}</p>
                                    {p.paid_date && <p className="text-[9px] text-success">Cleared: {formatDate(p.paid_date)}</p>}
                                  </div>

                                  <Badge className={
                                    isPaid ? "bg-emerald-950/40 text-emerald-400 border-emerald-800/60" :
                                    p.status === "late" ? "bg-rose-950/40 text-rose-400 border-rose-800/60" : "bg-zinc-800 text-zinc-400"
                                  } variant="outline">
                                    {p.status}
                                  </Badge>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </Card>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-muted-foreground flex flex-col items-center gap-2">
                      <DollarSign className="w-8 h-8 text-zinc-600" />
                      <p>No active payment schedules or financing history located.</p>
                    </div>
                  )}
                </TabsContent>

                {/* 4. Documents Tab */}
                <TabsContent value="documents" className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Identity Details */}
                    <Card className="p-4 bg-zinc-900/40 border-zinc-800 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-zinc-800 pb-1.5">KYC Identification Details</h4>
                      <div className="text-xs space-y-2">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">ID Type/Number:</span>
                          <span className="font-bold text-white">{customer.id_number || customer.national_id || "—"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Expiry Date:</span>
                          <span className="font-bold text-white">{customer.id_expiry_date ? formatDate(customer.id_expiry_date) : "—"}</span>
                        </div>
                      </div>
                    </Card>

                    {/* Document Upload Previews */}
                    <Card className="p-4 bg-zinc-900/40 border-zinc-800 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-zinc-800 pb-1.5">KYC Verified Uploads</h4>
                      <div className="space-y-2.5">
                        {customer.driver_license_url ? (
                          <a 
                            href={customer.driver_license_url} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="p-2.5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 flex items-center justify-between hover:bg-emerald-500/10 transition-all text-xs"
                          >
                            <span className="flex items-center gap-2 text-emerald-400 font-bold">
                              <Shield className="w-4 h-4" /> Driver License
                            </span>
                            <span className="text-[10px] text-muted-foreground hover:underline">View Upload →</span>
                          </a>
                        ) : (
                          <div className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/20 text-xs text-muted-foreground text-center">
                            No Driver License uploaded.
                          </div>
                        )}

                        {customer.passport_url ? (
                          <a 
                            href={customer.passport_url} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="p-2.5 rounded-lg border border-blue-500/20 bg-blue-500/5 flex items-center justify-between hover:bg-blue-500/10 transition-all text-xs"
                          >
                            <span className="flex items-center gap-2 text-blue-400 font-bold">
                              <ShieldCheck className="w-4 h-4" /> Passport Document
                            </span>
                            <span className="text-[10px] text-muted-foreground hover:underline">View Upload →</span>
                          </a>
                        ) : (
                          <div className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/20 text-xs text-muted-foreground text-center">
                            No Passport Document uploaded.
                          </div>
                        )}
                      </div>
                    </Card>
                  </div>

                  {additionalImages.length > 0 && (
                    <Card className="p-4 bg-zinc-900/40 border-zinc-800 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-zinc-800 pb-1.5">Additional Identity Photos</h4>
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                        {additionalImages.map((img: string, idx: number) => (
                          <a 
                            key={idx} 
                            href={img} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="aspect-square rounded-lg border border-zinc-800 overflow-hidden hover:opacity-80 transition-opacity bg-zinc-900"
                          >
                            <img src={img} alt={`Kyc Extra ${idx + 1}`} className="w-full h-full object-cover" />
                          </a>
                        ))}
                      </div>
                    </Card>
                  )}
                </TabsContent>

                {/* 5. Notes Tab */}
                <TabsContent value="notes" className="space-y-4">
                  <Card className="p-5 bg-zinc-900/40 border-zinc-800">
                    <div className="flex items-center gap-2 border-b border-zinc-800 pb-2 mb-3">
                      <Notebook className="w-4 h-4 text-electric shrink-0" />
                      <h4 className="text-xs font-bold uppercase tracking-wider">Internal Dealership CRM Notes</h4>
                    </div>

                    {customer.notes ? (
                      <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap bg-zinc-950/40 p-3 rounded-lg border border-zinc-900">
                        {customer.notes}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground italic text-center py-6">
                        No internal notes or observations have been written for this buyer yet.
                      </p>
                    )}
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Sidebar Profile/Directory Helper Field
function ProfileField({ icon: Icon, label, value, isTel, isMail }: {
  icon: any; label: string; value?: string | null; isTel?: boolean; isMail?: boolean;
}) {
  const content = value ? (
    isTel ? (
      <a href={`tel:${value}`} className="text-xs font-semibold text-electric hover:underline">{value}</a>
    ) : isMail ? (
      <a href={`mailto:${value}`} className="text-xs font-semibold text-electric hover:underline break-all">{value}</a>
    ) : (
      <div className="text-xs font-semibold text-white break-words">{value}</div>
    )
  ) : (
    <div className="text-xs text-muted-foreground italic">Not registered</div>
  );

  return (
    <div className="flex items-start gap-2.5 p-2 rounded-lg bg-zinc-950/20 border border-zinc-900 hover:bg-zinc-900/50 transition-all">
      <div className="p-1.5 rounded bg-zinc-900 text-muted-foreground shrink-0 mt-0.5 border border-zinc-800">
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[9px] text-muted-foreground uppercase font-bold tracking-wider">{label}</div>
        {content}
      </div>
    </div>
  );
}
