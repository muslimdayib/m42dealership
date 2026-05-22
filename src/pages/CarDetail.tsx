import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { ArrowLeft, Car as CarIcon, AlertTriangle, Pencil, Trash2, Star, X } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { CarExpensesPanel } from "@/components/CarExpensesPanel";
import { CarRepairsPanel } from "@/components/CarRepairsPanel";
import { CarDocumentsPanel } from "@/components/CarDocumentsPanel";
import { CarFormDialog } from "@/components/CarFormDialog";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { isVehicleSold } from "@/lib/vehicle-status";

export default function CarDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const { canViewFinancials, canManage, isAdmin } = useAuth();
  const [car, setCar] = useState<any>(null);
  const [images, setImages] = useState<any[]>([]);
  const [carExpensesTotal, setCarExpensesTotal] = useState(0);
  const [repairsTotal, setRepairsTotal] = useState(0);
  const [auctionTotal, setAuctionTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    setLoading(true);
    const [{ data: c }, { data: imgs }, { data: exps }, { data: reps }, { data: aucs }] = await Promise.all([
      supabase.from("cars").select("*, branches(name, currency)").eq("id", id!).single(),
      supabase.from("car_images").select("*").eq("car_id", id!).order("is_primary", { ascending: false }),
      supabase.from("car_expenses").select("amount").eq("car_id", id!),
      supabase.from("repairs").select("total_cost, parts_cost, labor_cost").eq("car_id", id!),
      (supabase as any).from("auction_purchases").select("winning_bid, buyer_premium, gate_fee, other_fees, transport_cost, shipping_cost, insurance_cost, port_fees, customs_fees, delivery_cost").eq("car_id", id!),
    ]);
    setCar(c);
    setImages(imgs ?? []);
    const expSum = (exps ?? []).reduce((s: number, e: any) => s + Number(e.amount ?? 0), 0);
    const repSum = (reps ?? []).reduce((s: number, r: any) => s + Number(r.total_cost ?? (Number(r.parts_cost ?? 0) + Number(r.labor_cost ?? 0))), 0);
    const aucSum = (aucs ?? []).reduce((s: number, a: any) => s + Number(a.winning_bid ?? 0) + Number(a.buyer_premium ?? 0) + Number(a.gate_fee ?? 0) + Number(a.other_fees ?? 0) + Number(a.transport_cost ?? 0) + Number(a.shipping_cost ?? 0) + Number(a.insurance_cost ?? 0) + Number(a.port_fees ?? 0) + Number(a.customs_fees ?? 0) + Number(a.delivery_cost ?? 0), 0);
    setCarExpensesTotal(expSum);
    setRepairsTotal(repSum);
    setAuctionTotal(aucSum);
    setLoading(false);
  }

  async function deleteCar() {
    if (!car) return;
    setDeleting(true);
    // Best-effort cleanup of storage objects
    const paths = images.map((i) => i.storage_path).filter(Boolean) as string[];
    if (paths.length > 0) await supabase.storage.from("car-images").remove(paths);
    const { error } = await supabase.from("cars").delete().eq("id", car.id);
    setDeleting(false);
    if (error) return toast.error(error.message);
    toast.success("Vehicle deleted");
    navigate("/admin/inventory");
  }

  async function deleteImage(img: any) {
    if (!confirm("Remove this photo?")) return;
    if (img.storage_path) await supabase.storage.from("car-images").remove([img.storage_path]);
    const { error } = await supabase.from("car_images").delete().eq("id", img.id);
    if (error) return toast.error(error.message);
    load();
  }

  async function setPrimary(img: any) {
    // Clear current primary then set this one
    await supabase.from("car_images").update({ is_primary: false }).eq("car_id", car.id);
    const { error } = await supabase.from("car_images").update({ is_primary: true }).eq("id", img.id);
    if (error) return toast.error(error.message);
    toast.success("Cover photo updated");
    load();
  }

  if (loading) return <AppLayout><p className="text-muted-foreground">Loading…</p></AppLayout>;
  if (!car) return <AppLayout><p>Car not found</p></AppLayout>;

  const currency = car.branches?.currency ?? currentBranch?.currency ?? "USD";
  const expenseTotal = carExpensesTotal + repairsTotal + auctionTotal;
  const totalInvestment = Number(car.purchase_price ?? 0) + expenseTotal;
  const projectedProfit = Number(car.selling_price ?? 0) - totalInvestment;
  const profitWarning = car.selling_price && projectedProfit < totalInvestment * 0.05;

  return (
    <AppLayout>
      <div className="max-w-6xl space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Link to="/admin/inventory" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to inventory
          </Link>
          {canManage && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil className="w-4 h-4" /> Edit
              </Button>
              {isAdmin && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive">
                      <Trash2 className="w-4 h-4" /> Delete
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this vehicle?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This permanently removes {car.year} {car.make} {car.model}, all its photos, expenses, and repair records. This cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={deleteCar} disabled={deleting}>
                        {deleting ? "Deleting…" : "Delete vehicle"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <Card className="overflow-hidden bg-secondary aspect-[4/3]">
              {images[0] ? (
                <img src={images[0].image_url} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <CarIcon className="w-16 h-16 text-muted-foreground/40" />
                </div>
              )}
            </Card>
            {images.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {images.map((img) => (
                  <div key={img.id} className="relative group aspect-square rounded-md overflow-hidden border border-border bg-secondary">
                    <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                    {img.is_primary && (
                      <div className="absolute top-1 left-1 bg-primary text-primary-foreground rounded-full p-1">
                        <Star className="w-3 h-3" fill="currentColor" />
                      </div>
                    )}
                    {canManage && (
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1">
                        {!img.is_primary && (
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-white hover:bg-white/20" onClick={() => setPrimary(img)} title="Make cover">
                            <Star className="w-3.5 h-3.5" />
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-white hover:bg-white/20" onClick={() => deleteImage(img)} title="Delete">
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge variant="secondary" className="mb-2 capitalize">{car.status}</Badge>
                <h1 className="tracking-tight text-3xl font-bold">{car.year} {car.make} {car.model}</h1>
                <p className="text-muted-foreground">{car.color} · {car.transmission ?? "—"} · {car.engine_type ?? "—"}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Card className="p-4">
                <p className="text-xs text-muted-foreground">Listed Price</p>
                <p className="tracking-tight text-xl font-bold text-primary">{formatCurrency(car.selling_price, currency)}</p>
              </Card>
              {canViewFinancials && (
                <Card className="p-4 col-span-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-3">Total Investment Breakdown</p>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Purchase Price</span>
                      <span className="font-mono">{formatCurrency(car.purchase_price, currency)}</span>
                    </div>
                    {carExpensesTotal > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Car Expenses</span>
                        <span className="font-mono">{formatCurrency(carExpensesTotal, currency)}</span>
                      </div>
                    )}
                    {repairsTotal > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Repairs & Parts</span>
                        <span className="font-mono">{formatCurrency(repairsTotal, currency)}</span>
                      </div>
                    )}
                    {auctionTotal > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>Auction Costs</span>
                        <span className="font-mono">{formatCurrency(auctionTotal, currency)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold border-t pt-2">
                      <span>Total Investment</span>
                      <span className="font-mono text-warning">{formatCurrency(totalInvestment, currency)}</span>
                    </div>
                    {car.selling_price && (
                      <div className={`flex justify-between font-bold text-base pt-1 ${projectedProfit >= 0 ? 'text-success' : 'text-destructive'}`}>
                        <span>Net {projectedProfit >= 0 ? 'Profit' : 'Loss'}</span>
                        <span className="font-mono">{formatCurrency(projectedProfit, currency)}</span>
                      </div>
                    )}
                  </div>
                </Card>
              )}
            </div>


            {canViewFinancials && car.internal_notes && (
              <Card className="p-4 border-warning/40 bg-warning/5">
                <p className="text-xs uppercase tracking-wide text-warning mb-1">Internal notes (admin only)</p>
                <p className="text-sm whitespace-pre-wrap">{car.internal_notes}</p>
              </Card>
            )}

            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm pt-2">
              <div><span className="text-muted-foreground">VIN:</span> {car.vin ?? "—"}</div>
              <div><span className="text-muted-foreground">Mileage:</span> {car.mileage?.toLocaleString() ?? "—"} mi</div>
              <div><span className="text-muted-foreground">Title:</span> <span className="capitalize">{car.title_type}</span></div>
              <div><span className="text-muted-foreground">Condition:</span> <span className="capitalize">{car.condition}</span></div>
              <div><span className="text-muted-foreground">Auction:</span> {car.auction_source ?? "—"}</div>
              <div><span className="text-muted-foreground">Arrived:</span> {formatDate(car.arrival_date)}</div>
            </div>
          </div>
        </div>

        {canManage && (
          <>
            {isVehicleSold(car.status) && (
              <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                This car is {car.status}. You can view records but cannot add new expenses or repairs.
              </div>
            )}
            <Tabs defaultValue="expenses">
              <TabsList>
                <TabsTrigger value="expenses">Expenses</TabsTrigger>
                <TabsTrigger value="repairs">Repairs</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
              </TabsList>
              <TabsContent value="expenses" className="mt-4">
                <CarExpensesPanel carId={car.id} currency={currency} onChange={load} readonly={isVehicleSold(car.status)} carStatus={car.status} />
              </TabsContent>
              <TabsContent value="repairs" className="mt-4">
                <CarRepairsPanel carId={car.id} currency={currency} readonly={isVehicleSold(car.status)} />
              </TabsContent>
              <TabsContent value="documents" className="mt-4">
                <CarDocumentsPanel carId={car.id} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </div>

      <CarFormDialog open={editOpen} onOpenChange={setEditOpen} onSaved={load} car={car} />
    </AppLayout>
  );
}
