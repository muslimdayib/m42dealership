import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Plus, Trash2, Receipt } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";
import { isVehicleSold, SOLD_VEHICLE_ERROR } from "@/lib/vehicle-status";

interface Props { carId: string; currency: string; onChange?: () => void; readonly?: boolean; carStatus?: string }
interface Category { id: string; name: string }

export function CarExpensesPanel({ carId, currency, onChange, readonly, carStatus }: Props) {
  const { user, isAdmin } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [form, setForm] = useState({ category_id: "", description: "", amount: "", expense_date: new Date().toISOString().slice(0, 10) });

  useEffect(() => { load(); }, [carId]);

  async function load() {
    const [cats, exps] = await Promise.all([
      supabase.from("expense_categories").select("*").order("name"),
      supabase.from("car_expenses").select("*, expense_categories(name)").eq("car_id", carId).order("expense_date", { ascending: false }),
    ]);
    setCategories(cats.data ?? []);
    setExpenses(exps.data ?? []);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) return toast.error("Enter a valid amount");
    if (isVehicleSold(carStatus)) return toast.error(SOLD_VEHICLE_ERROR);
    const { error } = await supabase.from("car_expenses").insert({
      car_id: carId,
      category_id: form.category_id || null,
      description: form.description.trim() || null,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);

    // Auto-create service invoice for the expense
    await supabase.from("invoices").insert({
      type: "service",
      car_id: carId,
      amount: Number(form.amount),
      amount_paid: Number(form.amount),
      balance: 0,
      currency: currency || "USD",
      status: "paid",
      issued_at: new Date().toISOString(),
      due_date: form.expense_date,
      created_by: user?.id ?? null,
    });

    toast.success("Expense added");
    setOpen(false);
    setForm({ category_id: "", description: "", amount: "", expense_date: new Date().toISOString().slice(0, 10) });
    load();
    onChange?.();
  }

  async function addCategory() {
    if (!newCatName.trim()) return;
    const { data, error } = await supabase.from("expense_categories").insert({ name: newCatName.trim() }).select().single();
    if (error) return toast.error(error.message);
    setNewCatName("");
    setNewCatOpen(false);
    setCategories([...categories, data]);
    setForm({ ...form, category_id: data.id });
    toast.success("Category added");
  }

  async function remove(id: string) {
    if (!confirm("Delete this expense?")) return;
    const { error } = await supabase.from("car_expenses").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
    onChange?.();
  }

  const total = expenses.reduce((s, e) => s + Number(e.amount ?? 0), 0);

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="tracking-tight text-xl font-semibold">Expenses</h3>
          <p className="text-sm text-muted-foreground">Total: <span className="font-mono font-bold text-warning">{formatCurrency(total, currency)}</span></p>
        </div>
        {!readonly && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild><Button variant="premium" size="sm"><Plus className="w-4 h-4" /> Add</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
            <form onSubmit={save} className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label>Category</Label>
                  <button type="button" onClick={() => setNewCatOpen(!newCatOpen)} className="text-xs text-primary hover:underline">+ New category</button>
                </div>
                {newCatOpen ? (
                  <div className="flex gap-2">
                    <Input placeholder="Category name" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
                    <Button type="button" size="sm" onClick={addCategory}>Add</Button>
                  </div>
                ) : (
                  <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Amount *</Label>
                <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional notes" />
              </div>
              <DialogFooter>
                <Button type="submit" variant="premium">Save</Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        )}
      </div>

      {expenses.length === 0 ? (
        <div className="text-center py-10">
          <Receipt className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">No expenses recorded yet.</p>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {expenses.map((e) => (
            <div key={e.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{e.expense_categories?.name ?? "Uncategorized"}</p>
                <p className="text-xs text-muted-foreground">{formatDate(e.expense_date)} · {e.description ?? "—"}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold">{formatCurrency(e.amount, currency)}</span>
                {isAdmin && (
                  <Button size="icon" variant="ghost" onClick={() => remove(e.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
