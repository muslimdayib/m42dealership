import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Truck, Search, Anchor, Package, CheckCircle2 } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";
import { STAGES, StageKey, landedCost, autoStage } from "@/lib/auction";

export default function Auctions() {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [cars, setCars] = useState<any[]>([]);
  const [tab, setTab] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>({
    car_id: "", source_id: "", auction_date: new Date().toISOString().slice(0, 10),
    lot_number: "", winning_bid: "", buyer_premium: "0", gate_fee: "0", other_fees: "0",
    payment_status: "pending",
  });

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);
  async function load() {
    if (!currentBranch) return;
    const [p, s, c] = await Promise.all([
      (supabase as any).from("auction_purchases").select("*, cars(id, code, year, make, model), auction_sources(id, code, name, country)").order("created_at", { ascending: false }),
      (supabase as any).from("auction_sources").select("id, code, name").eq("is_active", true).order("name"),
      supabase.from("cars").select("id, code, year, make, model").eq("branch_id", currentBranch.id).order("created_at", { ascending: false }),
    ]);
    setRows(p.data ?? []);
    setSources(s.data ?? []);
    setCars(c.data ?? []);
  }

  const cur = currentBranch?.currency;

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (sourceFilter !== "all" && r.source_id !== sourceFilter) return false;
      if (stageFilter !== "all" && r.current_stage !== stageFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const car = r.cars ? `${r.cars.year} ${r.cars.make} ${r.cars.model}`.toLowerCase() : "";
        const src = (r.auction_sources?.name ?? "").toLowerCase();
        if (!car.includes(q) && !src.includes(q) && !(r.code ?? "").toLowerCase().includes(q) && !(r.lot_number ?? "").toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, sourceFilter, stageFilter]);

  const stats = useMemo(() => {
    const total = rows.length;
    const spent = rows.reduce((s, r) => s + landedCost(r), 0);
    const inTransit = rows.filter((r) => r.current_stage === "transit").length;
    const inCustoms = rows.filter((r) => r.current_stage === "customs").length;
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
    const deliveredMonth = rows.filter((r) => r.delivered_date && new Date(r.delivered_date) >= monthStart).length;
    return { total, spent, inTransit, inCustoms, deliveredMonth };
  }, [rows]);

  const byStage: Record<StageKey, any[]> = useMemo(() => {
    const m: Record<string, any[]> = {};
    STAGES.forEach((s) => (m[s.key] = []));
    rows.forEach((r) => { (m[r.current_stage as StageKey] ?? m.purchased).push(r); });
    return m as Record<StageKey, any[]>;
  }, [rows]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBranch) return;
    if (!form.source_id || !form.winning_bid) return toast.error("Auction house and winning bid are required");
    const payload: any = {
      branch_id: currentBranch.id,
      car_id: form.car_id || null,
      source_id: form.source_id,
      auction_date: form.auction_date,
      lot_number: form.lot_number || null,
      winning_bid: Number(form.winning_bid),
      buyer_premium: Number(form.buyer_premium || 0),
      gate_fee: Number(form.gate_fee || 0),
      other_fees: Number(form.other_fees || 0),
      payment_status: form.payment_status,
      current_stage: form.payment_status === "paid" ? "payment" : "purchased",
      created_by: user?.id ?? null,
    };
    const { data, error } = await (supabase as any).from("auction_purchases").insert(payload).select().single();
    if (error) return toast.error(error.message);
    toast.success(`Auction purchase ${data.code} added`);
    setOpen(false);
    setForm({ car_id: "", source_id: "", auction_date: new Date().toISOString().slice(0, 10), lot_number: "", winning_bid: "", buyer_premium: "0", gate_fee: "0", other_fees: "0", payment_status: "pending" });
    load();
  }

  return (
    <AppLayout title="Auctions">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Auction Tracking</h2>
            <p className="text-sm text-muted-foreground">From hammer drop to garage delivery.</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/admin/auction-sources")}>Houses</Button>
            <Button variant="premium" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> New Purchase</Button>
          </div>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
            <TabsTrigger value="list">List</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-4 mt-4">
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <StatCard label="Total Cars" value={stats.total} icon={<Package className="w-5 h-5" />} />
              <StatCard label="Total Spent" value={formatCurrency(stats.spent, cur)} icon={<Truck className="w-5 h-5" />} variant="success" />
              <StatCard label="In Transit" value={stats.inTransit} icon={<Truck className="w-5 h-5" />} />
              <StatCard label="At Customs" value={stats.inCustoms} icon={<Anchor className="w-5 h-5" />} />
              <StatCard label="Delivered (Month)" value={stats.deliveredMonth} icon={<CheckCircle2 className="w-5 h-5" />} variant="success" />
            </div>

            <Card className="p-4">
              <h3 className="tracking-tight font-semibold mb-3">Spent per Auction House</h3>
              <div className="space-y-2">
                {sources.map((s) => {
                  const total = rows.filter((r) => r.source_id === s.id).reduce((sum, r) => sum + landedCost(r), 0);
                  const count = rows.filter((r) => r.source_id === s.id).length;
                  return (
                    <div key={s.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                      <div className="text-sm"><span className="font-mono text-xs text-muted-foreground mr-2">{s.code}</span>{s.name}</div>
                      <div className="text-right">
                        <div className="font-mono font-semibold">{formatCurrency(total, cur)}</div>
                        <div className="text-xs text-muted-foreground">{count} car(s)</div>
                      </div>
                    </div>
                  );
                })}
                {sources.length === 0 && <p className="text-sm text-muted-foreground">No active auction houses yet.</p>}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="pipeline" className="mt-4">
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
              {STAGES.map((s) => (
                <Card key={s.key} className="p-3 min-h-[200px]">
                  <div className="tracking-tight font-semibold text-sm mb-2 flex items-center justify-between">
                    {s.label}
                    <Badge variant="secondary" className="text-xs">{byStage[s.key].length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {byStage[s.key].map((r) => (
                      <button
                        key={r.id}
                        onClick={() => navigate(`/admin/auctions/${r.id}`)}
                        className="block w-full text-left p-2 rounded-md border hover:bg-muted text-xs"
                      >
                        <div className="font-mono text-[10px] text-muted-foreground">{r.code}</div>
                        <div className="font-medium truncate">
                          {r.cars ? `${r.cars.year} ${r.cars.make} ${r.cars.model}` : (r.lot_number ? `Lot ${r.lot_number}` : "—")}
                        </div>
                        <div className="text-muted-foreground truncate">{r.auction_sources?.name ?? "—"}</div>
                      </button>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="list" className="space-y-4 mt-4">
            <Card className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2 relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Search code, lot, car, house…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
                <Select value={sourceFilter} onValueChange={setSourceFilter}>
                  <SelectTrigger><SelectValue placeholder="House" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All houses</SelectItem>
                    {sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={stageFilter} onValueChange={setStageFilter}>
                  <SelectTrigger><SelectValue placeholder="Stage" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All stages</SelectItem>
                    {STAGES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </Card>
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>House</TableHead>
                    <TableHead>Lot</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead className="text-right">Landed Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => navigate(`/admin/auctions/${r.id}`)}>
                      <TableCell className="font-mono text-xs">{r.code}</TableCell>
                      <TableCell>{r.cars ? `${r.cars.year} ${r.cars.make} ${r.cars.model}` : "—"}</TableCell>
                      <TableCell>{r.auction_sources?.name ?? "—"}</TableCell>
                      <TableCell>{r.lot_number ?? "—"}</TableCell>
                      <TableCell>{formatDate(r.auction_date)}</TableCell>
                      <TableCell><Badge variant="secondary" className="capitalize">{STAGES.find(s => s.key === r.current_stage)?.label ?? r.current_stage}</Badge></TableCell>
                      <TableCell className="text-right font-mono">{formatCurrency(landedCost(r), cur)}</TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-10">No auction purchases match.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>New Auction Purchase</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Auction House *</Label>
                <Select value={form.source_id} onValueChange={(v) => setForm({ ...form, source_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Choose" /></SelectTrigger>
                  <SelectContent>{sources.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <Label>Vehicle (optional)</Label>
                <Select value={form.car_id || "none"} onValueChange={(v) => setForm({ ...form, car_id: v === "none" ? "" : v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Link later —</SelectItem>
                    {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.year} {c.make} {c.model}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Auction Date</Label><Input type="date" value={form.auction_date} onChange={(e) => setForm({ ...form, auction_date: e.target.value })} /></div>
              <div><Label>Lot #</Label><Input value={form.lot_number} onChange={(e) => setForm({ ...form, lot_number: e.target.value })} /></div>
              <div><Label>Winning Bid *</Label><Input type="number" step="0.01" value={form.winning_bid} onChange={(e) => setForm({ ...form, winning_bid: e.target.value })} /></div>
              <div><Label>Buyer Premium</Label><Input type="number" step="0.01" value={form.buyer_premium} onChange={(e) => setForm({ ...form, buyer_premium: e.target.value })} /></div>
              <div><Label>Gate Fee</Label><Input type="number" step="0.01" value={form.gate_fee} onChange={(e) => setForm({ ...form, gate_fee: e.target.value })} /></div>
              <div><Label>Other Fees</Label><Input type="number" step="0.01" value={form.other_fees} onChange={(e) => setForm({ ...form, other_fees: e.target.value })} /></div>
              <div className="col-span-2">
                <Label>Payment Status</Label>
                <Select value={form.payment_status} onValueChange={(v) => setForm({ ...form, payment_status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="partial">Partially Paid</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
