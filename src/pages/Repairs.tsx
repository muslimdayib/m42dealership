import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDate } from "@/lib/format";
import { Plus, Wrench, Eye, Pencil, Trash2, Search } from "lucide-react";
import { RepairFormDialog } from "@/components/RepairFormDialog";
import { toast } from "sonner";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline", in_progress: "secondary", completed: "default",
};

const CATEGORIES = [
  "Engine", "Transmission", "Brakes", "Suspension", "Electrical",
  "Body/Paint", "Interior", "AC/Heating", "Tires/Wheels",
  "Washing/Detailing", "Diagnostics", "Other",
];

export default function Repairs() {
  const { currentBranch } = useBranch();
  const { canManage } = useAuth();
  const [rows, setRows] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterCat, setFilterCat] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minCost, setMinCost] = useState("");
  const [maxCost, setMaxCost] = useState("");

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data, error } = await supabase
      .from("repairs")
      .select("*, cars!inner(id, make, model, year, code, branch_id)")
      .eq("cars.branch_id", currentBranch.id)
      .order("repair_date", { ascending: false });
    if (error) toast.error(error.message);
    setRows(data ?? []);
  }

  async function remove(id: string) {
    const { error } = await supabase.from("repairs").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Repair deleted");
    load();
  }

  const filtered = useMemo(() => rows.filter((r) => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (filterCat !== "all" && r.category !== filterCat) return false;
    if (from && r.repair_date < from) return false;
    if (to && r.repair_date > to) return false;
    const cost = Number(r.total_cost ?? 0);
    if (minCost && cost < Number(minCost)) return false;
    if (maxCost && cost > Number(maxCost)) return false;
    if (search) {
      const s = search.toLowerCase();
      const carLabel = `${r.cars?.year ?? ""} ${r.cars?.make ?? ""} ${r.cars?.model ?? ""}`.toLowerCase();
      if (!(r.code ?? "").toLowerCase().includes(s) &&
          !(r.issue_description ?? "").toLowerCase().includes(s) &&
          !(r.mechanic_name ?? "").toLowerCase().includes(s) &&
          !carLabel.includes(s)) return false;
    }
    return true;
  }), [rows, search, filterStatus, filterCat, from, to, minCost, maxCost]);

  const total = filtered.reduce((s, r) => s + Number(r.total_cost ?? 0), 0);
  const avg = filtered.length === 0 ? 0 : total / filtered.length;

  const mostRepairedCar = useMemo(() => {
    const m = new Map<string, { name: string; carId: string; count: number; cost: number }>();
    rows.forEach((r) => {
      if (!r.cars) return;
      const k = r.cars.id;
      const cur = m.get(k) ?? { name: `${r.cars.year} ${r.cars.make} ${r.cars.model}`, carId: r.cars.id, count: 0, cost: 0 };
      cur.count += 1; cur.cost += Number(r.total_cost ?? 0); m.set(k, cur);
    });
    return [...m.values()].sort((a, b) => b.count - a.count)[0];
  }, [rows]);

  const mostCommonCategory = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => { if (r.category) m.set(r.category, (m.get(r.category) ?? 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  }, [rows]);

  return (
    <AppLayout title="Repairs">
      <div className="space-y-6 max-w-7xl">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-5 bg-gradient-surface">
            <p className="text-xs text-muted-foreground uppercase">Total spend</p>
            <p className="tracking-tight text-2xl font-bold">{formatCurrency(total, currentBranch?.currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">{filtered.length} repairs</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Average cost</p>
            <p className="tracking-tight text-2xl font-bold">{formatCurrency(avg, currentBranch?.currency)}</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Most repaired car</p>
            {mostRepairedCar ? (
              <Link to={`/admin/inventory/${mostRepairedCar.carId}`} className="hover:text-primary">
                <p className="tracking-tight text-base font-semibold leading-tight">{mostRepairedCar.name}</p>
                <p className="text-xs text-muted-foreground">{mostRepairedCar.count} repairs · {formatCurrency(mostRepairedCar.cost, currentBranch?.currency)}</p>
              </Link>
            ) : <p className="text-sm text-muted-foreground">—</p>}
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase">Top category</p>
            <p className="tracking-tight text-base font-semibold">{mostCommonCategory ?? "—"}</p>
          </Card>
        </div>

        <div className="flex flex-wrap gap-2 items-end justify-between">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9 w-56" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="in_progress">In progress</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            <div><Label className="text-xs text-muted-foreground">From</Label><Input type="date" className="w-36" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
            <div><Label className="text-xs text-muted-foreground">To</Label><Input type="date" className="w-36" value={to} onChange={(e) => setTo(e.target.value)} /></div>
            <div><Label className="text-xs text-muted-foreground">Min $</Label><Input type="number" className="w-24" value={minCost} onChange={(e) => setMinCost(e.target.value)} /></div>
            <div><Label className="text-xs text-muted-foreground">Max $</Label><Input type="number" className="w-24" value={maxCost} onChange={(e) => setMaxCost(e.target.value)} /></div>
          </div>
          {canManage && (
            <Button variant="premium" onClick={() => { setEditing(null); setOpen(true); }}>
              <Plus className="w-4 h-4" /> Log Repair
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <Wrench className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No repairs match your filters.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.code ?? "—"}</TableCell>
                    <TableCell className="text-sm">{formatDate(r.repair_date)}</TableCell>
                    <TableCell>
                      {r.cars && (
                        <Link to={`/admin/inventory/${r.cars.id}`} className="hover:text-primary text-sm font-medium">
                          {r.cars.year} {r.cars.make} {r.cars.model}
                        </Link>
                      )}
                    </TableCell>
                    <TableCell>{r.category ? <Badge variant="secondary">{r.category}</Badge> : "—"}</TableCell>
                    <TableCell className="text-sm max-w-xs truncate">{r.issue_description}</TableCell>
                    <TableCell><Badge variant={STATUS_VARIANT[r.status] ?? "outline"} className="capitalize">{(r.status ?? "pending").replace("_", " ")}</Badge></TableCell>
                    <TableCell className="text-right font-mono font-semibold">{formatCurrency(r.total_cost, currentBranch?.currency)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild size="icon" variant="ghost" title="View"><Link to={`/admin/repairs/${r.id}`}><Eye className="w-4 h-4" /></Link></Button>
                        {canManage && (
                          <>
                            <Button size="icon" variant="ghost" onClick={() => { setEditing(r); setOpen(true); }} title="Edit"><Pencil className="w-4 h-4" /></Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" title="Delete"><Trash2 className="w-4 h-4" /></Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete this repair?</AlertDialogTitle>
                                  <AlertDialogDescription>{r.code} — {formatCurrency(r.total_cost, currentBranch?.currency)}. Cannot be undone.</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => remove(r.id)}>Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <RepairFormDialog open={open} onOpenChange={setOpen} onSaved={load} repair={editing} />
    </AppLayout>
  );
}
