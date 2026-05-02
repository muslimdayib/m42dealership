import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Search, Car as CarIcon } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { CarFormDialog } from "@/components/CarFormDialog";

interface CarRow {
  id: string;
  make: string;
  model: string;
  year: number;
  vin: string | null;
  color: string | null;
  status: "available" | "reserved" | "sold";
  purchase_price: number;
  selling_price: number | null;
  car_images: { image_url: string; is_primary: boolean }[];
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

  useEffect(() => {
    if (currentBranch) load();
  }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    setLoading(true);
    const { data } = await supabase
      .from("cars")
      .select("id, make, model, year, vin, color, status, purchase_price, selling_price, car_images(image_url, is_primary)")
      .eq("branch_id", currentBranch.id)
      .order("created_at", { ascending: false });
    setCars((data as any[] as CarRow[]) ?? []);
    setLoading(false);
  }

  const filtered = cars.filter((c) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      c.make.toLowerCase().includes(s) ||
      c.model.toLowerCase().includes(s) ||
      c.vin?.toLowerCase().includes(s) ||
      String(c.year).includes(s)
    );
  });

  return (
    <AppLayout title="Inventory">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by make, model, VIN…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          {canManage && (
            <Button variant="premium" onClick={() => setOpen(true)}>
              <Plus className="w-4 h-4" /> Add Car
            </Button>
          )}
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading inventory…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center bg-card">
            <CarIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="font-display text-xl font-semibold mb-1">No cars yet</h3>
            <p className="text-muted-foreground mb-4">Add your first vehicle to start tracking inventory.</p>
            {canManage && (
              <Button variant="premium" onClick={() => setOpen(true)}>
                <Plus className="w-4 h-4" /> Add Car
              </Button>
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((c) => {
              const primary = c.car_images?.find((i) => i.is_primary) || c.car_images?.[0];
              return (
                <Link key={c.id} to={`/inventory/${c.id}`}>
                  <Card className="overflow-hidden bg-gradient-surface hover:shadow-elegant transition-all group h-full">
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
                    </div>
                    <div className="p-4 space-y-2">
                      <div>
                        <h3 className="font-display font-semibold text-lg leading-tight">{c.year} {c.make} {c.model}</h3>
                        <p className="text-xs text-muted-foreground">{c.color ?? "—"} · VIN {c.vin?.slice(-6) ?? "—"}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-border">
                        <span className="text-xs text-muted-foreground">Listed</span>
                        <span className="font-mono font-semibold text-primary">{formatCurrency(c.selling_price ?? 0, currentBranch?.currency)}</span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <CarFormDialog open={open} onOpenChange={setOpen} onSaved={load} />
    </AppLayout>
  );
}
