import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { ArrowLeft, Save } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { toast } from "sonner";
import { STAGES, landedCost, autoStage } from "@/lib/auction";

export default function AuctionDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const [data, setData] = useState<any>(null);
  const [cars, setCars] = useState<any[]>([]);
  const cur = currentBranch?.currency;

  useEffect(() => { if (id) load(); }, [id]);
  async function load() {
    const [r, c] = await Promise.all([
      (supabase as any).from("auction_purchases").select("*, cars(id, code, year, make, model), auction_sources(id, code, name, country)").eq("id", id).maybeSingle(),
      supabase.from("cars").select("id, code, year, make, model").order("created_at", { ascending: false }),
    ]);
    if (r.error) return toast.error(r.error.message);
    setData(r.data);
    setCars(c.data ?? []);
  }

  function setField(k: string, v: any) { setData({ ...data, [k]: v }); }

  async function save() {
    const stage = autoStage(data);
    const payload = { ...data, current_stage: stage };
    delete payload.cars; delete payload.auction_sources;
    const { error } = await (supabase as any).from("auction_purchases").update(payload).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(`Saved — stage: ${STAGES.find(s => s.key === stage)?.label}`);
    load();
  }

  if (!data) return <AppLayout title="Auction"><div className="p-6 text-muted-foreground">Loading…</div></AppLayout>;

  const total = landedCost(data);

  const Field = ({ label, k, type = "text" }: any) => (
    <div>
      <Label>{label}</Label>
      <Input type={type} value={data[k] ?? ""} onChange={(e) => setField(k, type === "number" ? e.target.value : e.target.value)} />
    </div>
  );
  const Money = ({ label, k }: any) => (
    <div>
      <Label>{label}</Label>
      <Input type="number" step="0.01" value={data[k] ?? 0} onChange={(e) => setField(k, e.target.value)} />
    </div>
  );

  return (
    <AppLayout title={`Auction ${data.code}`}>
      <div className="space-y-6 max-w-5xl">
        <div className="flex justify-between items-center">
          <Button variant="ghost" onClick={() => navigate("/admin/auctions")}><ArrowLeft className="w-4 h-4" /> Back</Button>
          <Button variant="premium" onClick={save}><Save className="w-4 h-4" /> Save</Button>
        </div>

        <Card className="p-5 space-y-4">
          <div className="flex justify-between items-start flex-wrap gap-3">
            <div>
              <div className="font-mono text-xs text-muted-foreground">{data.code}</div>
              <h2 className="tracking-tight text-2xl font-bold">
                {data.cars ? `${data.cars.year} ${data.cars.make} ${data.cars.model}` : "Unlinked Vehicle"}
              </h2>
              <div className="text-sm text-muted-foreground">{data.auction_sources?.name} · Lot {data.lot_number ?? "—"}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">Total Landed Cost</div>
              <div className="font-mono text-2xl font-bold text-success">{formatCurrency(total, cur)}</div>
              <Badge className="mt-1 capitalize">{STAGES.find(s => s.key === data.current_stage)?.label}</Badge>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <Label>Linked Car</Label>
              <Select value={data.car_id || "none"} onValueChange={(v) => setField("car_id", v === "none" ? null : v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {cars.map((c) => <SelectItem key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.year} {c.make} {c.model}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Field label="Auction Date" k="auction_date" type="date" />
            <Field label="Lot #" k="lot_number" />
          </div>
        </Card>

        {/* Stage 1 + 2: Purchase & Payment */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">1–2. Purchase & Payment</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Money label="Winning Bid" k="winning_bid" />
            <Money label="Buyer Premium" k="buyer_premium" />
            <Money label="Gate Fee" k="gate_fee" />
            <Money label="Other Fees" k="other_fees" />
            <Field label="Payment Date" k="payment_date" type="date" />
            <Field label="Payment Method" k="payment_method" />
            <div>
              <Label>Status</Label>
              <Select value={data.payment_status ?? "pending"} onValueChange={(v) => setField("payment_status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="partial">Partially Paid</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* Stage 3: Title */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">3. Title / Documents Received</h3>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date Received" k="title_received_date" type="date" />
          </div>
        </Card>

        {/* Stage 4: Loaded */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">4. Loaded / Picked Up</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Pickup Date" k="pickup_date" type="date" />
            <Field label="Transport Company" k="transport_company" />
            <Money label="Transport Cost" k="transport_cost" />
          </div>
        </Card>

        {/* Stage 5: Transit */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">5. In Transit</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Shipping Company" k="shipping_company" />
            <Field label="Container #" k="container_number" />
            <Field label="Tracking #" k="tracking_number" />
            <Field label="Estimated Arrival" k="estimated_arrival" type="date" />
            <Money label="Shipping Cost" k="shipping_cost" />
            <Money label="Insurance" k="insurance_cost" />
          </div>
        </Card>

        {/* Stage 6: Port */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">6. At Port</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Arrival Date" k="port_arrival_date" type="date" />
            <Field label="Port Name" k="port_name" />
            <Money label="Port Fees" k="port_fees" />
          </div>
        </Card>

        {/* Stage 7: Customs */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">7. Customs Clearance</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Clearance Date" k="customs_clearance_date" type="date" />
            <Money label="Customs Fees" k="customs_fees" />
            <Field label="Agent" k="customs_agent" />
          </div>
        </Card>

        {/* Stage 8: Delivered */}
        <Card className="p-5 space-y-3">
          <h3 className="tracking-tight font-semibold">8. Delivered</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Delivery Date" k="delivered_date" type="date" />
            <Money label="Delivery Cost" k="delivery_cost" />
            <Field label="Condition on Arrival" k="arrival_condition" />
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <Label>Notes</Label>
          <Textarea rows={3} value={data.notes ?? ""} onChange={(e) => setField("notes", e.target.value)} />
        </Card>

        <div className="flex justify-end">
          <Button variant="premium" onClick={save}><Save className="w-4 h-4" /> Save Changes</Button>
        </div>
      </div>
    </AppLayout>
  );
}
