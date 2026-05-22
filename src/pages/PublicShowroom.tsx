import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "@/components/PublicLayout";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Search, Car as CarIcon } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface PublicCar {
  id: string;
  make: string;
  model: string;
  year: number;
  color: string | null;
  mileage: number | null;
  transmission: string | null;
  selling_price: number | null;
  branch_id: string;
  branches?: { name: string; currency: string } | null;
  car_images: { image_url: string; is_primary: boolean }[];
}

export default function PublicShowroom() {
  const [cars, setCars] = useState<PublicCar[]>([]);
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState<string>("all");
  const [sort, setSort] = useState<"newest" | "price-asc" | "price-desc">("newest");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    // Public-safe column projection — never request purchase_price, minimum_price, internal_notes
    const [{ data: cs }, { data: bs }] = await Promise.all([
      supabase
        .from("cars")
        .select("id, make, model, year, color, mileage, transmission, selling_price, branch_id, branches(name, currency), car_images(image_url, is_primary)")
        .eq("status", "available")
        .order("created_at", { ascending: false }),
      supabase.from("branches").select("id, name").order("name"),
    ]);
    setCars((cs as any) ?? []);
    setBranches(bs ?? []);
    setLoading(false);
  }

  const filtered = useMemo(() => {
    let list = cars.filter((c) => {
      if (branch !== "all" && c.branch_id !== branch) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      return c.make.toLowerCase().includes(s) || c.model.toLowerCase().includes(s) || String(c.year).includes(s);
    });
    if (sort === "price-asc") list = [...list].sort((a, b) => (a.selling_price ?? 0) - (b.selling_price ?? 0));
    if (sort === "price-desc") list = [...list].sort((a, b) => (b.selling_price ?? 0) - (a.selling_price ?? 0));
    return list;
  }, [cars, search, branch, sort]);

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden bg-background border-b border-border/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20 text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-4">
            Find your next <span className="text-primary">premium ride</span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Hand-picked vehicles, transparent pricing, and a no-pressure showroom experience across our locations.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search by make, model, year…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={branch} onValueChange={setBranch}>
            <SelectTrigger className="sm:w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All locations</SelectItem>
              {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v: any) => setSort(v)}>
            <SelectTrigger className="sm:w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="price-asc">Price: Low to High</SelectItem>
              <SelectItem value="price-desc">Price: High to Low</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading inventory…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <CarIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <h3 className="tracking-tight text-xl font-semibold mb-1">No vehicles match your search</h3>
            <p className="text-muted-foreground">Try adjusting your filters or browse all locations.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((c) => {
              const primary = c.car_images?.find((i) => i.is_primary) || c.car_images?.[0];
              const currency = c.branches?.currency ?? "USD";
              return (
                <Link key={c.id} to={`/showroom/${c.id}`}>
                  <Card className="overflow-hidden bg-gradient-surface hover:shadow-md transition-all group h-full">
                    <div className="aspect-[4/3] bg-secondary relative overflow-hidden">
                      {primary ? (
                        <img src={primary.image_url} alt={`${c.year} ${c.make} ${c.model}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><CarIcon className="w-12 h-12 text-muted-foreground/40" /></div>
                      )}
                      {c.branches?.name && <Badge variant="secondary" className="absolute top-3 right-3">{c.branches.name}</Badge>}
                    </div>
                    <div className="p-5 space-y-2">
                      <div>
                        <h3 className="tracking-tight font-semibold text-lg leading-tight">{c.year} {c.make} {c.model}</h3>
                        <p className="text-xs text-muted-foreground">
                          {c.color ?? "—"} · {c.transmission ?? "—"} · {c.mileage?.toLocaleString() ?? "—"} mi
                        </p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-border">
                        <span className="text-xs text-muted-foreground">Asking price</span>
                        <span className="font-mono text-lg font-semibold text-primary">
                          {c.selling_price ? formatCurrency(c.selling_price, currency) : "Contact us"}
                        </span>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
