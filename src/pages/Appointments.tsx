import { useEffect, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { Calendar, Phone, Mail, Trash2 } from "lucide-react";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

interface Appt {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  message: string | null;
  preferred_date: string | null;
  status: string;
  created_at: string;
  cars: { id: string; year: number; make: string; model: string } | null;
  branches: { name: string } | null;
}

const statusColor: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  confirmed: "default",
  completed: "outline",
  cancelled: "destructive",
};

export default function Appointments() {
  const [appts, setAppts] = useState<Appt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("appointments")
      .select("id, customer_name, customer_phone, customer_email, message, preferred_date, status, created_at, cars(id, year, make, model), branches(name)")
      .order("created_at", { ascending: false });
    setAppts((data as any) ?? []);
    setLoading(false);
  }

  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Status updated");
    load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this appointment?")) return;
    const { error } = await supabase.from("appointments").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  const filtered = filter === "all" ? appts : appts.filter((a) => a.status === filter);

  return (
    <AppLayout title="Appointments">
      <div className="space-y-6 max-w-5xl">
        <div className="flex items-center gap-3">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>
          <span className="text-sm text-muted-foreground">{filtered.length} request{filtered.length === 1 ? "" : "s"}</span>
        </div>

        {loading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No appointments to show.</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((a) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display text-lg font-semibold">{a.customer_name}</h3>
                      <Badge variant={statusColor[a.status] ?? "secondary"} className="capitalize">{a.status}</Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                      <a href={`tel:${a.customer_phone}`} className="inline-flex items-center gap-1 hover:text-primary"><Phone className="w-3.5 h-3.5" /> {a.customer_phone}</a>
                      {a.customer_email && (
                        <a href={`mailto:${a.customer_email}`} className="inline-flex items-center gap-1 hover:text-primary"><Mail className="w-3.5 h-3.5" /> {a.customer_email}</a>
                      )}
                    </div>
                    {a.cars && (
                      <p className="text-sm">
                        Interested in: <span className="font-medium">{a.cars.year} {a.cars.make} {a.cars.model}</span>
                        {a.branches?.name && <span className="text-muted-foreground"> · {a.branches.name}</span>}
                      </p>
                    )}
                    {a.preferred_date && (
                      <p className="text-sm text-muted-foreground">Preferred date: {formatDate(a.preferred_date)}</p>
                    )}
                    {a.message && <p className="text-sm bg-muted/30 rounded-md p-3">{a.message}</p>}
                    <p className="text-xs text-muted-foreground">Submitted {formatDate(a.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={a.status} onValueChange={(v) => setStatus(a.id, v)}>
                      <SelectTrigger className="h-8 w-[140px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button size="icon" variant="ghost" onClick={() => remove(a.id)}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
