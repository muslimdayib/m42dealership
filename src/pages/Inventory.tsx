import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Search, Car as CarIcon, Pencil, Trash2, Eye, LayoutGrid, List } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { CarFormDialog } from "@/components/CarFormDialog";
import { toast } from "sonner";

interface CarRow {
  id: string;
  code: string | null;
  make: string;
  model: string;
  year: number;
  vin: string | null;
  color: string | null;
  status: "available" | "reserved" | "sold";
  purchase_price: number;
  selling_price: number | null;
  minimum_price: number | null;
  mileage: number | null;
  transmission: string | null;
  engine_type: string | null;
  condition: string;
  title_type: string;
  auction_source: string | null;
  arrival_date: string | null;
  shipping_details: string | null;
  notes: string | null;
  car_images: { image_url: string; is_primary: boolean; storage_path: string | null }[];
}

const statusVariant: Record<string, "default" | "secondary" | "destructive"> = {
  available: "default",
  reserved: "secondary",
  sold: "destructive",
};

export default function Inventory() {
  const { currentBranch } = useBranch();
  const { canManage } = useAuth();
  const [cars, setCars] = useState<CarRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CarRow | null>(null);
  const [view, setView] = useState<"grid" | "table">("table");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (currentBranch) load();
  }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("cars")
      .select("*, car_images(image_url, is_primary, storage_path)")
      .eq("branch_id", currentBranch.id)
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    setCars((data as any[] as CarRow[]) ?? []);
    setLoading(false);
  }

  function openAdd() {
    setEditing(null);
    setOpen(true);
  }

  function openEdit(car: CarRow) {
    setEditing(car);
    setOpen(true);
  }

  async function handleDelete(car: CarRow) {
    setDeletingId(car.id);
    const paths = (car.car_images ?? []).map((i) => i.storage_path).filter(Boolean) as string[];
    if (paths.length > 0) await supabase.storage.from("car-images").remove(paths);
    const { error } = await supabase.from("cars").delete().eq("id", car.id);
    setDeletingId(null);
    if (error) return toast.error(error.message);
    toast.success("Vehicle deleted");
    load();
  }

  const filtered = cars.filter((c) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      c.make.toLowerCase().includes(s) ||
      c.model.toLowerCase().includes(s) ||
      c.vin?.toLowerCase().includes(s) ||
      c.code?.toLowerCase().includes(s) ||
      String(c.year).includes(s)
    );
  });

  return (
    <AppLayout title="Inventory">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by ID, make, model, VIN…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <div className="flex items-center gap-2">
            <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as any)} variant="outline" size="sm">
              <ToggleGroupItem value="table" aria-label="Table view"><List className="w-4 h-4" /></ToggleGroupItem>
              <ToggleGroupItem value="grid" aria-label="Grid view"><LayoutGrid className="w-4 h-4" /></ToggleGroupItem>
            </ToggleGroup>
            {canManage && (
              <Button variant="premium" onClick={openAdd}>
                <Plus className="w-4 h-4" /> Add Car
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading inventory…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center bg-card">
            <CarIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="font-display text-xl font-semibold mb-1">No cars yet</h3>
            <p className="text-muted-foreground mb-4">Add your first vehicle to start tracking inventory.</p>
            {canManage && (
              <Button variant="premium" onClick={openAdd}>
                <Plus className="w-4 h-4" /> Add Car
              </Button>
            )}
          </Card>
        ) : view === "table" ? (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">Car ID</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>VIN</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const primary = c.car_images?.find((i) => i.is_primary) || c.car_images?.[0];
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs">{c.code ?? "—"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-md bg-secondary overflow-hidden flex-shrink-0">
                            {primary ? (
                              <img src={primary.image_url} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center"><CarIcon className="w-5 h-5 text-muted-foreground/50" /></div>
                            )}
                          </div>
                          <div>
                            <div className="font-medium">{c.year} {c.make} {c.model}</div>
                            <div className="text-xs text-muted-foreground">{c.color ?? "—"}{c.mileage ? ` · ${c.mileage.toLocaleString()} mi` : ""}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">{c.vin ?? "—"}</TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(c.selling_price ?? 0, currentBranch?.currency)}</TableCell>
                      <TableCell><Badge variant={statusVariant[c.status]} className="capitalize">{c.status}</Badge></TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild size="icon" variant="ghost" title="View">
                            <Link to={`/admin/inventory/${c.id}`}><Eye className="w-4 h-4" /></Link>
                          </Button>
                          {canManage && (
                            <>
                              <Button size="icon" variant="ghost" title="Edit" onClick={() => openEdit(c)}>
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" title="Delete">
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete this vehicle?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Permanently removes <span className="font-medium">{c.code} — {c.year} {c.make} {c.model}</span>, all its photos, expenses, and repair records. This cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDelete(c)} disabled={deletingId === c.id}>
                                      {deletingId === c.id ? "Deleting…" : "Delete vehicle"}
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((c) => {
              const primary = c.car_images?.find((i) => i.is_primary) || c.car_images?.[0];
              return (
                <Card key={c.id} className="overflow-hidden bg-gradient-surface hover:shadow-elegant transition-all group h-full">
                  <Link to={`/admin/inventory/${c.id}`}>
                    <div className="aspect-[4/3] bg-secondary relative overflow-hidden">
                      {primary ? (
                        <img src={primary.image_url} alt={`${c.make} ${c.model}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <CarIcon className="w-12 h-12 text-muted-foreground/40" />
                        </div>
                      )}
                      <Badge variant={statusVariant[c.status]} className="absolute top-3 right-3 capitalize">
                        {c.status}
                      </Badge>
                      <span className="absolute top-3 left-3 bg-background/90 backdrop-blur px-2 py-0.5 rounded text-xs font-mono">{c.code ?? "—"}</span>
                    </div>
                  </Link>
                  <div className="p-4 space-y-2">
                    <div>
                      <h3 className="font-display font-semibold text-lg leading-tight">{c.year} {c.make} {c.model}</h3>
                      <p className="text-xs text-muted-foreground">{c.color ?? "—"} · VIN {c.vin?.slice(-6) ?? "—"}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-border">
                      <span className="font-mono font-semibold text-primary">{formatCurrency(c.selling_price ?? 0, currentBranch?.currency)}</span>
                      {canManage && (
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(c)}>
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive">
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete this vehicle?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Permanently removes {c.code} — {c.year} {c.make} {c.model}.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(c)} disabled={deletingId === c.id}>
                                  {deletingId === c.id ? "Deleting…" : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <CarFormDialog open={open} onOpenChange={setOpen} onSaved={load} car={editing ?? undefined} />
    </AppLayout>
  );
}
