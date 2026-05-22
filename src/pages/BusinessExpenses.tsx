import { useEffect, useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { formatCurrency, formatDate } from "@/lib/format";
import { Plus, Search, Receipt as ReceiptIcon, Pencil, Trash2, Paperclip, Repeat, CalendarClock } from "lucide-react";
import { toast } from "sonner";

type Cat = { id: string; name: string; group_name: string };
type Row = {
  id: string;
  code: string | null;
  category_id: string | null;
  sub_category: string | null;
  amount: number;
  expense_date: string;
  description: string | null;
  payment_method: string;
  receipt_url: string | null;
  receipt_path: string | null;
  is_recurring: boolean;
  recurring_frequency: string | null;
  next_due_date: string | null;
  business_expense_categories?: { name: string; group_name: string } | null;
};

const FREQS = ["weekly", "monthly", "quarterly", "yearly"];
const PAYMENTS = ["cash", "transfer", "card", "mobile_money", "cheque"];

const blank = () => ({
  category_id: "",
  sub_category: "",
  amount: "",
  expense_date: new Date().toISOString().slice(0, 10),
  description: "",
  payment_method: "cash",
  is_recurring: false,
  recurring_frequency: "monthly",
  next_due_date: "",
});

export default function BusinessExpenses() {
  const { currentBranch } = useBranch();
  const { user } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [cats, setCats] = useState<Cat[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [form, setForm] = useState(blank());
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => { loadCats(); }, []);
  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function loadCats() {
    const { data } = await supabase.from("business_expense_categories").select("*").order("group_name").order("name");
    setCats((data ?? []) as Cat[]);
  }

  async function load() {
    if (!currentBranch) return;
    const { data, error } = await supabase
      .from("business_expenses")
      .select("*, business_expense_categories(name, group_name)")
      .eq("branch_id", currentBranch.id)
      .order("expense_date", { ascending: false });
    if (error) toast.error(error.message);
    setRows((data ?? []) as any);
  }

  function openAdd() {
    setEditing(null);
    setForm(blank());
    setFile(null);
    setOpen(true);
  }

  function openEdit(r: Row) {
    setEditing(r);
    setForm({
      category_id: r.category_id ?? "",
      sub_category: r.sub_category ?? "",
      amount: String(r.amount ?? ""),
      expense_date: r.expense_date,
      description: r.description ?? "",
      payment_method: r.payment_method ?? "cash",
      is_recurring: r.is_recurring,
      recurring_frequency: r.recurring_frequency ?? "monthly",
      next_due_date: r.next_due_date ?? "",
    });
    setFile(null);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBranch) return;
    if (!form.category_id) return toast.error("Choose a category");
    if (!form.amount || Number(form.amount) <= 0) return toast.error("Enter a valid amount");

    setSaving(true);
    let receipt_url = editing?.receipt_url ?? null;
    let receipt_path = editing?.receipt_path ?? null;

    if (file) {
      const ext = file.name.split(".").pop();
      const path = `${currentBranch.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await supabase.storage.from("expense-receipts").upload(path, file);
      if (up.error) {
        setSaving(false);
        return toast.error(up.error.message);
      }
      const { data: signed } = await supabase.storage.from("expense-receipts").createSignedUrl(path, 60 * 60 * 24 * 365);
      receipt_path = path;
      receipt_url = signed?.signedUrl ?? null;
    }

    const payload = {
      branch_id: currentBranch.id,
      category_id: form.category_id,
      sub_category: form.sub_category || null,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      description: form.description || null,
      payment_method: form.payment_method,
      is_recurring: form.is_recurring,
      recurring_frequency: form.is_recurring ? form.recurring_frequency : null,
      next_due_date: form.is_recurring && form.next_due_date ? form.next_due_date : null,
      receipt_url,
      receipt_path,
    };

    const res = editing
      ? await supabase.from("business_expenses").update(payload).eq("id", editing.id)
      : await supabase.from("business_expenses").insert({ ...payload, created_by: user?.id ?? null });

    setSaving(false);
    if (res.error) return toast.error(res.error.message);
    toast.success(editing ? "Expense updated" : "Expense added");
    setOpen(false);
    load();
  }

  async function remove(r: Row) {
    if (r.receipt_path) await supabase.storage.from("expense-receipts").remove([r.receipt_path]);
    const { error } = await supabase.from("business_expenses").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success("Expense deleted");
    load();
  }

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (filterCat !== "all" && r.category_id !== filterCat) return false;
      if (from && r.expense_date < from) return false;
      if (to && r.expense_date > to) return false;
      if (search) {
        const s = search.toLowerCase();
        if (
          !(r.code ?? "").toLowerCase().includes(s) &&
          !(r.description ?? "").toLowerCase().includes(s) &&
          !(r.business_expense_categories?.name ?? "").toLowerCase().includes(s) &&
          !(r.sub_category ?? "").toLowerCase().includes(s)
        ) return false;
      }
      return true;
    });
  }, [rows, search, filterCat, from, to]);

  const total = filtered.reduce((s, r) => s + Number(r.amount), 0);
  const recurringTotal = rows.filter((r) => r.is_recurring).reduce((s, r) => s + Number(r.amount), 0);
  const upcoming = rows
    .filter((r) => r.is_recurring && r.next_due_date)
    .sort((a, b) => (a.next_due_date! < b.next_due_date! ? -1 : 1))
    .slice(0, 5);

  const groupedCats = useMemo(() => {
    const m = new Map<string, Cat[]>();
    cats.forEach((c) => { if (!m.has(c.group_name)) m.set(c.group_name, []); m.get(c.group_name)!.push(c); });
    return [...m.entries()];
  }, [cats]);

  return (
    <AppLayout title="Business Expenses">
      <div className="space-y-6 max-w-7xl">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-5 bg-gradient-surface">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total (filtered)</p>
            <p className="tracking-tight text-3xl font-bold text-warning">{formatCurrency(total, currentBranch?.currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">{filtered.length} entries</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><Repeat className="w-3.5 h-3.5" /> Recurring</p>
            <p className="tracking-tight text-3xl font-bold">{formatCurrency(recurringTotal, currentBranch?.currency)}</p>
            <p className="text-xs text-muted-foreground mt-1">{rows.filter((r) => r.is_recurring).length} active</p>
          </Card>
          <Card className="p-5">
            <p className="text-xs text-muted-foreground uppercase tracking-wide flex items-center gap-1"><CalendarClock className="w-3.5 h-3.5" /> Upcoming</p>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted-foreground mt-2">None scheduled</p>
            ) : (
              <ul className="text-sm mt-2 space-y-1">
                {upcoming.map((u) => (
                  <li key={u.id} className="flex justify-between gap-2">
                    <span className="truncate">{u.business_expense_categories?.name}</span>
                    <span className="text-muted-foreground">{formatDate(u.next_due_date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-wrap gap-3 items-end justify-between">
          <div className="flex flex-wrap gap-2 items-end">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input className="pl-9 w-64" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={filterCat} onValueChange={setFilterCat}>
              <SelectTrigger className="w-52"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.group_name} · {c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <div>
              <Label className="text-xs text-muted-foreground">From</Label>
              <Input type="date" className="w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">To</Label>
              <Input type="date" className="w-40" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="premium" onClick={openAdd}><Plus className="w-4 h-4" /> Add Expense</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>{editing ? "Edit Expense" : "Add Business Expense"}</DialogTitle></DialogHeader>
              <form onSubmit={save} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Category *</Label>
                    <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {groupedCats.map(([group, list]) => (
                          <div key={group}>
                            <div className="px-2 py-1 text-[10px] uppercase tracking-wide text-muted-foreground">{group}</div>
                            {list.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                          </div>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Sub-category</Label>
                    <Input value={form.sub_category} onChange={(e) => setForm({ ...form, sub_category: e.target.value })} placeholder="Optional detail" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Amount *</Label>
                    <Input type="number" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date *</Label>
                    <Input type="date" required value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Payment Method</Label>
                    <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{PAYMENTS.map((p) => <SelectItem key={p} value={p}>{p.replace("_", " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Receipt (image/PDF)</Label>
                    <Input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
                <div className="flex items-center justify-between border border-border rounded-md p-3">
                  <div className="flex items-center gap-3">
                    <Repeat className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <Label className="cursor-pointer">Recurring expense</Label>
                      <p className="text-xs text-muted-foreground">Mark as repeating to track upcoming dues.</p>
                    </div>
                  </div>
                  <Switch checked={form.is_recurring} onCheckedChange={(v) => setForm({ ...form, is_recurring: v })} />
                </div>
                {form.is_recurring && (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Frequency</Label>
                      <Select value={form.recurring_frequency} onValueChange={(v) => setForm({ ...form, recurring_frequency: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{FREQS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Next due date</Label>
                      <Input type="date" value={form.next_due_date} onChange={(e) => setForm({ ...form, next_due_date: e.target.value })} />
                    </div>
                  </div>
                )}
                <DialogFooter>
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" variant="premium" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {filtered.length === 0 ? (
          <Card className="p-12 text-center">
            <ReceiptIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No business expenses match your filters.</p>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.code ?? "—"}</TableCell>
                    <TableCell className="text-sm">{formatDate(r.expense_date)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="secondary">{r.business_expense_categories?.name ?? "—"}</Badge>
                        {r.is_recurring && <Badge variant="outline" className="gap-1"><Repeat className="w-3 h-3" />{r.recurring_frequency}</Badge>}
                      </div>
                      {r.sub_category && <p className="text-xs text-muted-foreground mt-1">{r.sub_category}</p>}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{r.description ?? "—"}</TableCell>
                    <TableCell className="text-xs capitalize">{r.payment_method.replace("_", " ")}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">{formatCurrency(r.amount, currentBranch?.currency)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        {r.receipt_url && (
                          <Button asChild size="icon" variant="ghost" title="View receipt">
                            <a href={r.receipt_url} target="_blank" rel="noopener noreferrer"><Paperclip className="w-4 h-4" /></a>
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" onClick={() => openEdit(r)} title="Edit"><Pencil className="w-4 h-4" /></Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" title="Delete"><Trash2 className="w-4 h-4" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
                              <AlertDialogDescription>{r.code} — {formatCurrency(r.amount, currentBranch?.currency)}. This cannot be undone.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => remove(r)}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
