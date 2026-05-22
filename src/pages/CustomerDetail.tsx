import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { CustomerTag } from "./Customers";
import {
  ArrowLeft, Trash2, Mail, Phone, MapPin, IdCard, StickyNote,
  ShoppingBag, DollarSign, Pencil, FileText, Calendar, Briefcase,
  Globe, Shield, ExternalLink, MessageSquare, Clock, Heart, Award,
  CheckCircle2, User
} from "lucide-react";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/format";
import { CustomerEditDialog } from "@/components/CustomerEditDialog";
import { ReceiptDialog } from "@/components/ReceiptDialog";
import { ErrorBoundary } from "@/components/ErrorBoundary";

/* ── helper: safe initials ── */
function getInitials(name?: string | null): string {
  if (!name) return "?";
  return name.split(" ").filter(Boolean).map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
}

/* ── SidebarField defined OUTSIDE the component to avoid re-creation ── */
function SidebarField({ icon: Icon, label, value, href, isTel, isMail }: {
  icon: any; label: string; value?: string | null; href?: string; isTel?: boolean; isMail?: boolean;
}) {
  const content = value ? (
    href ? (
      <a href={href} target="_blank" rel="noreferrer" className="text-sm font-medium text-electric hover:underline flex items-center gap-1">
        {value} <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
    ) : isTel ? (
      <a href={`tel:${value}`} className="text-sm font-medium hover:text-electric transition-colors">{value}</a>
    ) : isMail ? (
      <a href={`mailto:${value}`} className="text-sm font-medium hover:text-electric transition-colors break-all">{value}</a>
    ) : (
      <div className="text-sm font-medium break-words text-white">{value}</div>
    )
  ) : (
    <div className="text-sm text-muted-foreground">Not provided</div>
  );

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-white/[0.01] border border-white/5 hover:bg-white/[0.02] transition-all">
      <div className="p-2 rounded-lg bg-white/5 text-muted-foreground shrink-0 mt-0.5">
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">{label}</div>
        {content}
      </div>
    </div>
  );
}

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
    loadCustomerData();
  }, [id]);

  async function loadCustomerData() {
    setLoading(true);
    try {
      const { data: c, error } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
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
    } catch (err: any) {
      console.error("[CustomerDetail] load error:", err);
      toast.error(err?.message ?? "Failed to load customer");
    } finally {
      setLoading(false);
    }
  }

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

  if (loading) return <AppLayout title="Customer"><div className="p-6 text-muted-foreground">Loading customer profile…</div></AppLayout>;
  if (!customer) return <AppLayout title="Customer"><div className="p-6">Customer not found.</div></AppLayout>;

  const totalSpent = sales.reduce((sum, s) => sum + Number(s.final_price ?? s.selling_price ?? 0), 0);
  const purchases = sales.length;
  const tags: string[] = Array.isArray(customer.custom_tags) ? customer.custom_tags : [];
  const additionalImages: string[] = Array.isArray(customer.additional_images) ? customer.additional_images : [];

  return (
    <AppLayout title="Customer Profile">
      <ErrorBoundary>
        <div className="space-y-6 max-w-7xl pb-10">
          {/* Nav */}
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => navigate("/admin/customers")} className="hover:bg-white/5">
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to CRM List
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)} className="border-white/10 hover:bg-white/5">
                <Pencil className="w-4 h-4 mr-1.5" /> Edit Profile
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setConfirmDel(true)}>
                <Trash2 className="w-4 h-4 mr-1.5" /> Archive / Delete
              </Button>
            </div>
          </div>

          {/* Banner */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-electric/10 via-white/[0.02] to-transparent p-6">
            <div className="absolute -right-32 -top-32 w-96 h-96 bg-electric/10 rounded-full blur-[120px] pointer-events-none" />
            <div className="flex flex-col md:flex-row items-center md:items-start gap-6 relative z-10">
              <div className="w-28 h-28 rounded-full border-4 border-white/10 bg-white/5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xl">
                {customer.profile_picture_url ? (
                  <img
                    src={customer.profile_picture_url}
                    alt={customer.full_name ?? "Customer"}
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-electric/30 to-purple-500/30 flex items-center justify-center text-3xl font-extrabold text-white">
                    {getInitials(customer.full_name)}
                  </div>
                )}
              </div>
              <div className="text-center md:text-left flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                  <span className="font-mono text-xs text-muted-foreground bg-white/5 px-2.5 py-0.5 rounded-full border border-white/5">{customer.code ?? "—"}</span>
                  {tags.map((t) => (
                    <Badge key={t} className="bg-electric/15 border-transparent text-electric hover:bg-electric/15 font-semibold text-[10px] uppercase tracking-wider">{t}</Badge>
                  ))}
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-white">{customer.full_name ?? "Unknown"}</h1>
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> Registered {customer.created_at ? new Date(customer.created_at).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "—"}</span>
                  {customer.preferred_contact_method && (
                    <span className="flex items-center gap-1 capitalize"><MessageSquare className="w-3.5 h-3.5" /> Contact: {customer.preferred_contact_method}</span>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 w-full md:w-auto shrink-0 pt-4 md:pt-0 border-t border-white/5 md:border-0">
                <div className="text-center md:text-right p-4 rounded-xl bg-white/[0.02] border border-white/5 backdrop-blur-md">
                  <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1 flex items-center justify-center md:justify-end gap-1"><ShoppingBag className="w-3 h-3 text-electric" /> Purchases</div>
                  <div className="text-3xl font-extrabold text-white">{purchases}</div>
                </div>
                <div className="text-center md:text-right p-4 rounded-xl bg-white/[0.02] border border-white/5 backdrop-blur-md">
                  <div className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1 flex items-center justify-center md:justify-end gap-1"><DollarSign className="w-3 h-3 text-success" /> Total Spent</div>
                  <div className="text-3xl font-extrabold text-success font-mono">{formatCurrency(totalSpent)}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left sidebar */}
            <div className="lg:col-span-1 space-y-6">
              <Card className="p-5 glass-card border border-white/5 space-y-4">
                <h3 className="text-sm font-bold text-white tracking-wide border-b border-white/5 pb-2">Contact Directory</h3>
                <div className="space-y-3">
                  <SidebarField icon={Phone} label="Phone Line" value={customer.phone} isTel />
                  <SidebarField icon={MessageSquare} label="WhatsApp Messenger" value={customer.whatsapp} href={customer.whatsapp ? `https://wa.me/${customer.whatsapp.replace(/[^0-9]/g, "")}` : undefined} />
                  <SidebarField icon={Mail} label="Email Inbox" value={customer.email} isMail />
                  <SidebarField icon={MapPin} label="Street Address" value={customer.address} />
                </div>
              </Card>
              <Card className="p-5 glass-card border border-white/5 space-y-4">
                <h3 className="text-sm font-bold text-white tracking-wide border-b border-white/5 pb-2">Client Demographics</h3>
                <div className="space-y-3">
                  <SidebarField icon={Calendar} label="Date of Birth" value={customer.dob} />
                  <SidebarField icon={User} label="Gender" value={customer.gender} />
                  <SidebarField icon={Globe} label="Nationality" value={customer.nationality} />
                  <SidebarField icon={Briefcase} label="Occupation" value={customer.occupation} />
                </div>
              </Card>
              <Card className="p-5 glass-card border border-white/5 space-y-4">
                <h3 className="text-sm font-bold text-white tracking-wide border-b border-white/5 pb-2">KYC Verification Documents</h3>
                <div className="space-y-3">
                  <SidebarField icon={IdCard} label="Identity Doc Number" value={customer.id_number || customer.national_id} />
                  <SidebarField icon={Calendar} label="Document Expiry Date" value={customer.id_expiry_date} />
                </div>
                {customer.driver_license_url && (
                  <div className="p-3 rounded-lg border border-white/10 bg-white/5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2"><Shield className="w-5 h-5 text-success shrink-0" /><div><p className="text-xs font-semibold text-white">Driver License</p></div></div>
                    <Button size="sm" variant="secondary" asChild><a href={customer.driver_license_url} target="_blank" rel="noreferrer">View <ExternalLink className="w-3 h-3" /></a></Button>
                  </div>
                )}
                {customer.passport_url && (
                  <div className="p-3 rounded-lg border border-white/10 bg-white/5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2"><Shield className="w-5 h-5 text-success shrink-0" /><div><p className="text-xs font-semibold text-white">Passport / ID</p></div></div>
                    <Button size="sm" variant="secondary" asChild><a href={customer.passport_url} target="_blank" rel="noreferrer">View <ExternalLink className="w-3 h-3" /></a></Button>
                  </div>
                )}
                {additionalImages.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-1.5">Supporting Files</p>
                    <div className="grid grid-cols-3 gap-2">
                      {additionalImages.map((img, idx) => (
                        <a key={idx} href={img} target="_blank" rel="noreferrer" className="rounded-lg overflow-hidden border border-white/10 hover:border-white/20 bg-white/5 aspect-square block relative group">
                          <img src={img} alt={`doc-${idx}`} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>" }} />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><ExternalLink className="w-3.5 h-3.5 text-white" /></div>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>

            {/* Right main */}
            <div className="lg:col-span-2 space-y-6">
              <Card className="p-6 glass-card border border-white/5 space-y-3">
                <h2 className="text-base font-bold text-white flex items-center gap-2"><StickyNote className="w-4 h-4 text-electric" /> Notes</h2>
                <div className="p-4 rounded-xl bg-white/[0.01] border border-white/5 min-h-[80px] text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                  {customer.notes || "No notes."}
                </div>
              </Card>

              <Card className="p-6 glass-card border border-white/5 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-electric" /> Timeline</h2>
                <div className="space-y-6 pl-4 border-l-2 border-white/5 relative">
                  <div className="relative space-y-1.5">
                    <div className="absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full bg-electric border-2 border-[#121212]" />
                    <div className="text-xs font-mono text-muted-foreground flex items-center gap-1.5">
                      <Calendar className="w-3 h-3" /> {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : "—"}
                    </div>
                    <h4 className="text-sm font-bold text-white">Profile Created</h4>
                  </div>
                  {sales.map((s) => {
                    const car = cars[s.car_id];
                    return (
                      <div key={s.id} className="relative space-y-1.5">
                        <div className="absolute -left-[23px] top-1 w-3.5 h-3.5 rounded-full bg-success border-2 border-[#121212]" />
                        <div className="text-xs font-mono text-success flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {s.sale_date ? new Date(s.sale_date).toLocaleDateString() : "—"}
                        </div>
                        <h4 className="text-sm font-bold text-white">Vehicle: {car ? `${car.year} ${car.make} ${car.model}` : "Sale"}</h4>
                        <p className="text-xs text-muted-foreground">
                          Price: <span className="font-semibold text-white font-mono">{formatCurrency(Number(s.final_price ?? s.selling_price ?? 0))}</span> — <span className="capitalize text-white font-semibold">{s.payment_method ?? "N/A"}</span>
                        </p>
                      </div>
                    );
                  })}
                  {(customer.emergency_contact_name || customer.emergency_contact_phone) && (
                    <div className="relative space-y-1.5 pt-2">
                      <div className="absolute -left-[23px] top-3 w-3.5 h-3.5 rounded-full bg-purple-500 border-2 border-[#121212]" />
                      <div className="p-3.5 rounded-xl bg-purple-500/5 border border-purple-500/10 space-y-2 mt-2">
                        <div className="text-[10px] text-purple-400 font-bold uppercase tracking-wider flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> Emergency Contact</div>
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div><p className="text-muted-foreground">Name</p><p className="font-semibold text-white">{customer.emergency_contact_name || "—"}</p></div>
                          <div><p className="text-muted-foreground">Phone</p><p className="font-semibold text-white">{customer.emergency_contact_phone || "—"}</p></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </Card>

              <Card className="p-6 glass-card border border-white/5 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2"><ShoppingBag className="w-4 h-4 text-electric" /> Purchase History</h2>
                {sales.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No purchases yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground border-b border-white/5">
                        <tr>
                          <th className="text-left py-2.5 pr-4">Vehicle</th>
                          <th className="text-left py-2.5 pr-4">Date</th>
                          <th className="text-right py-2.5 pr-4">Price</th>
                          <th className="text-right py-2.5">Receipt</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {sales.map((s) => {
                          const car = cars[s.car_id];
                          return (
                            <tr key={s.id} className="hover:bg-white/[0.01] transition-colors group">
                              <td className="py-3.5 pr-4 cursor-pointer" onClick={() => navigate(`/admin/sales/${s.id}`)}>
                                {car ? (<div><div className="font-medium text-white group-hover:text-electric transition-colors">{car.year} {car.make} {car.model}</div><div className="text-[10px] font-mono text-muted-foreground mt-0.5">{car.code}</div></div>) : <span className="text-muted-foreground">—</span>}
                              </td>
                              <td className="py-3.5 pr-4 text-muted-foreground">{s.sale_date ? new Date(s.sale_date).toLocaleDateString() : "—"}</td>
                              <td className="py-3.5 pr-4 text-right font-semibold text-white font-mono">{formatCurrency(Number(s.final_price ?? s.selling_price ?? 0))}</td>
                              <td className="py-3.5 text-right">
                                <Button size="sm" variant="ghost" className="hover:bg-white/10 text-xs gap-1" onClick={() => setReceiptSaleId(s.id)}>
                                  <FileText className="w-3.5 h-3.5" /> Print
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="border-t border-white/5 font-semibold text-white">
                        <tr>
                          <td className="py-3.5 pr-4 flex items-center gap-1.5"><Award className="w-4 h-4 text-electric" /> Total</td>
                          <td></td>
                          <td className="py-3.5 pr-4 text-right text-success font-bold font-mono">{formatCurrency(totalSpent)}</td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </ErrorBoundary>

      <CustomerEditDialog
        customer={customer}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={(updated) => { if (updated) setCustomer((prev: any) => ({ ...prev, ...updated })); }}
      />
      <ReceiptDialog open={!!receiptSaleId} onOpenChange={(o) => !o && setReceiptSaleId(null)} saleId={receiptSaleId} />
      <AlertDialog open={confirmDel} onOpenChange={setConfirmDel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this customer?</AlertDialogTitle>
            <AlertDialogDescription>
              {sales.length > 0 ? `This customer has ${sales.length} purchase(s). They will be archived but history preserved.` : "This will archive the customer."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Confirm</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
}
