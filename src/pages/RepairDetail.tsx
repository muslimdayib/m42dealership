import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { ArrowLeft, Wrench, Trash2, Pencil } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { RepairFormDialog } from "@/components/RepairFormDialog";
import { toast } from "sonner";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline", in_progress: "secondary", completed: "default",
};

export default function RepairDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBranch } = useBranch();
  const { isAdmin, canManage } = useAuth();
  const [r, setR] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("repairs")
      .select("*, cars(id, make, model, year, code)")
      .eq("id", id!)
      .single();
    setR(data);
    setLoading(false);
  }

  async function remove() {
    const { error } = await supabase.from("repairs").delete().eq("id", id!);
    if (error) return toast.error(error.message);
    toast.success("Repair deleted");
    navigate("/admin/repairs");
  }

  if (loading) return <AppLayout><p className="text-muted-foreground">Loading…</p></AppLayout>;
  if (!r) return <AppLayout><p>Repair not found</p></AppLayout>;

  const currency = currentBranch?.currency ?? "USD";
  const parts = Array.isArray(r.images) ? (r.images as string[]) : [];

  return (
    <AppLayout>
      <div className="max-w-4xl space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Link to="/admin/repairs" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to repairs
          </Link>
          {canManage && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditOpen(true)}><Pencil className="w-4 h-4" /> Edit</Button>
              {isAdmin && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive"><Trash2 className="w-4 h-4" /> Delete</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this repair?</AlertDialogTitle>
                      <AlertDialogDescription>This permanently removes {r.code}. Cannot be undone.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={remove}>Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          )}
        </div>

        <Card className="p-6 space-y-4">
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs font-mono text-muted-foreground">{r.code}</p>
              <h1 className="tracking-tight text-2xl font-bold">{r.issue_description}</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {r.cars && (
                  <Link to={`/admin/inventory/${r.cars.id}`} className="hover:text-primary">
                    {r.cars.year} {r.cars.make} {r.cars.model} {r.cars.code ? `· ${r.cars.code}` : ""}
                  </Link>
                )}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {r.category && <Badge variant="secondary">{r.category}</Badge>}
              <Badge variant={STATUS_VARIANT[r.status] ?? "outline"} className="capitalize">{(r.status ?? "pending").replace("_", " ")}</Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div><p className="text-xs text-muted-foreground">Date</p><p className="font-medium">{formatDate(r.repair_date)}</p></div>
            <div><p className="text-xs text-muted-foreground">Mechanic</p><p className="font-medium">{r.mechanic_name ?? "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">Parts cost</p><p className="font-mono font-semibold">{formatCurrency(r.parts_cost, currency)}</p></div>
            <div><p className="text-xs text-muted-foreground">Labor cost</p><p className="font-mono font-semibold">{formatCurrency(r.labor_cost, currency)}</p></div>
          </div>

          <div className="border-t border-border pt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">Total repair cost</p>
            <p className="tracking-tight text-2xl font-bold">{formatCurrency(r.total_cost ?? (Number(r.parts_cost ?? 0) + Number(r.labor_cost ?? 0)), currency)}</p>
          </div>

          {r.parts_used && (
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Parts used</p>
              <p className="text-sm whitespace-pre-wrap">{r.parts_used}</p>
            </div>
          )}

          {r.notes && (
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Notes</p>
              <p className="text-sm whitespace-pre-wrap">{r.notes}</p>
            </div>
          )}

          {parts.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Receipts / Images</p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {parts.map((u, i) => (
                  <a key={i} href={u} target="_blank" rel="noopener noreferrer" className="block rounded-md overflow-hidden border border-border bg-secondary aspect-square">
                    <img src={u} alt={`receipt ${i + 1}`} className="w-full h-full object-cover" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </Card>

        {!parts.length && !r.notes && !r.parts_used && (
          <Card className="p-8 text-center">
            <Wrench className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">No additional details recorded.</p>
          </Card>
        )}
      </div>

      <RepairFormDialog open={editOpen} onOpenChange={setEditOpen} onSaved={load} repair={r} />
    </AppLayout>
  );
}
