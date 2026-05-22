import { useEffect, useMemo, useState, useRef } from "react";
import { useLocation, Link } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { FileText, Search, Eye, ExternalLink, DollarSign, TrendingUp, AlertTriangle, Ban } from "lucide-react";
import { InvoiceDialog } from "@/components/InvoiceDialog";
import { StatCard } from "@/components/StatCard";

const TYPE_LABEL: Record<string, string> = {
  sale: "Sale", installment: "Installment", repair: "Repair", service: "Service", proforma: "Proforma",
};

export default function Invoices() {
  const { currentBranch } = useBranch();
  const cur = currentBranch?.currency;
  const [rows, setRows] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showVoided, setShowVoided] = useState(false);
  const location = useLocation();
  const [target, setTarget] = useState<string | null>(location.state?.targetId ?? null);

  useEffect(() => {
    if (location.state?.targetId) {
      setTarget(location.state.targetId);
      window.history.replaceState({}, document.title);
    }
  }, [location.state?.targetId]);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  const isFormOpen = useRef(false);
  useEffect(() => {
    isFormOpen.current = !!target;
  }, [target]);

  // Realtime: auto-reload when invoices or sales change
  useEffect(() => {
    if (!currentBranch) return;
    const channel = supabase
      .channel("invoices-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "invoices" }, () => {
        if (!isFormOpen.current) {
          load();
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "sales" }, () => {
        if (!isFormOpen.current) {
          load();
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data } = await supabase
      .from("invoices")
      .select("*, customers(full_name), cars(make, model, year)")
      .order("issued_at", { ascending: false });
    setRows(data ?? []);
  }

  const filtered = useMemo(() => rows.filter((r) => {
    if (!showVoided && r.status === "void") return false;
    if (typeFilter !== "all" && r.type !== typeFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!`${r.code} ${r.customers?.full_name ?? ""}`.toLowerCase().includes(q)) return false;
    }
    return true;
  }), [rows, search, typeFilter, statusFilter, showVoided]);

  const summary = useMemo(() => {
    const paid = rows.filter(r => r.status === "paid").reduce((s, r) => s + Number(r.amount ?? 0), 0);
    const unpaid = rows.filter(r => r.status === "unpaid" || r.status === "partial").reduce((s, r) => s + Number(r.balance ?? r.amount ?? 0), 0);
    const voided = rows.filter(r => r.status === "void").reduce((s, r) => s + Number(r.amount ?? 0), 0);
    return { total: rows.length, paid, unpaid, voided };
  }, [rows]);

  return (
    <AppLayout title="Invoices">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Invoices</h2>
            <p className="text-sm text-muted-foreground">All sales, installment, repair, service, and proforma invoices.</p>
          </div>
          <Button 
            variant={showVoided ? "secondary" : "outline"} 
            size="sm"
            onClick={() => setShowVoided(!showVoided)}
          >
            {showVoided ? "Hide Cancelled" : "Show Cancelled"}
          </Button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Invoices" value={summary.total} icon={<FileText className="w-5 h-5" />} />
          <StatCard label="Paid" value={formatCurrency(summary.paid, cur)} icon={<TrendingUp className="w-5 h-5 text-success" />} variant="success" />
          <StatCard label="Unpaid / Partial" value={formatCurrency(summary.unpaid, cur)} icon={<AlertTriangle className="w-5 h-5 text-warning" />} variant={summary.unpaid > 0 ? "warning" : "default"} />
          <StatCard label="Void" value={formatCurrency(summary.voided, cur)} icon={<Ban className="w-5 h-5" />} />
        </div>

        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search invoice ID, customer…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger><SelectValue placeholder="Type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {Object.entries(TYPE_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
                <SelectItem value="void">Void</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Card>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center text-muted-foreground">
            <FileText className="w-12 h-12 mx-auto mb-3 opacity-50" />
            No invoices match your filters.
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Car</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.code}</TableCell>
                    <TableCell><Badge variant="secondary">{TYPE_LABEL[r.type] ?? r.type}</Badge></TableCell>
                    <TableCell>{r.customers?.full_name ?? "—"}</TableCell>
                    <TableCell>{r.cars ? `${r.cars.year} ${r.cars.make} ${r.cars.model}` : "—"}</TableCell>
                    <TableCell className="text-right font-mono">{formatCurrency(r.amount, r.currency || cur)}</TableCell>
                    <TableCell className="text-sm">{formatDate(r.issued_at)}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {r.sale_id && (
                          <Button size="icon" variant="ghost" asChild title="View Sale">
                            <Link to={`/admin/sales/${r.sale_id}`}>
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => setTarget(r.id)} title="View Invoice">
                          <Eye className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>

      <InvoiceDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} invoiceId={target} />
    </AppLayout>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    paid: "bg-green-500/15 text-green-600 border-green-500/30",
    partial: "bg-yellow-500/15 text-yellow-700 border-yellow-500/30",
    unpaid: "bg-red-500/15 text-red-600 border-red-500/30",
  };
  return <Badge variant="outline" className={`capitalize ${map[status] ?? ""}`}>{status}</Badge>;
}
