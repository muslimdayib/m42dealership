import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { Plus, Search, Users as UsersIcon, UserCheck, CalendarDays, Wallet } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { formatCurrency, formatDate } from "@/lib/format";
import { toast } from "sonner";

const EMPTY = {
  full_name: "", email: "", phone: "", national_id: "",
  position: "", department: "", employment_type: "full_time",
  hire_date: new Date().toISOString().slice(0, 10),
  base_salary: "0", pay_frequency: "monthly",
  bank_name: "", bank_account: "", address: "",
  emergency_contact_name: "", emergency_contact_phone: "",
};

export default function Employees() {
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [tab, setTab] = useState("active");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<any>(EMPTY);
  const [todayAtt, setTodayAtt] = useState<Record<string, any>>({});
  const [monthSalaries, setMonthSalaries] = useState<number>(0);

  useEffect(() => { if (currentBranch) load(); }, [currentBranch?.id]);

  async function load() {
    if (!currentBranch) return;
    const { data: emps } = await (supabase as any)
      .from("employees").select("*")
      .eq("branch_id", currentBranch.id)
      .order("created_at", { ascending: false });
    setRows(emps ?? []);

    const today = new Date().toISOString().slice(0, 10);
    const { data: att } = await (supabase as any)
      .from("attendance").select("*").eq("work_date", today);
    const map: Record<string, any> = {};
    (att ?? []).forEach((a: any) => { map[a.employee_id] = a; });
    setTodayAtt(map);

    const monthStart = new Date(); monthStart.setDate(1);
    const { data: sals } = await (supabase as any)
      .from("salary_payments").select("net_pay")
      .eq("branch_id", currentBranch.id)
      .gte("payment_date", monthStart.toISOString().slice(0, 10));
    setMonthSalaries((sals ?? []).reduce((s: number, r: any) => s + Number(r.net_pay || 0), 0));
  }

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (tab === "active" && r.status !== "active") return false;
      if (tab === "inactive" && r.status === "active") return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (r.full_name + " " + (r.code ?? "") + " " + (r.position ?? "") + " " + (r.department ?? "")).toLowerCase().includes(q);
      }
      return true;
    });
  }, [rows, tab, search]);

  const stats = useMemo(() => {
    const active = rows.filter((r) => r.status === "active").length;
    const presentToday = Object.values(todayAtt).filter((a: any) => a.status === "present" || a.check_in).length;
    const totalMonthly = rows.filter((r) => r.status === "active").reduce((s, r) => s + Number(r.base_salary || 0), 0);
    return { active, presentToday, totalMonthly };
  }, [rows, todayAtt]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentBranch) return;
    if (!form.full_name) return toast.error("Full name is required");
    const payload: any = {
      ...form,
      branch_id: currentBranch.id,
      base_salary: Number(form.base_salary || 0),
      created_by: user?.id ?? null,
    };
    const { error } = await (supabase as any).from("employees").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Employee added");
    setOpen(false);
    setForm(EMPTY);
    load();
  }

  async function quickCheck(emp: any) {
    const today = new Date().toISOString().slice(0, 10);
    const existing = todayAtt[emp.id];
    if (!existing) {
      const { error } = await (supabase as any).from("attendance").insert({
        employee_id: emp.id, branch_id: currentBranch?.id,
        work_date: today, check_in: new Date().toISOString(), status: "present",
        created_by: user?.id ?? null,
      });
      if (error) return toast.error(error.message);
      toast.success(`${emp.full_name} checked in`);
    } else if (!existing.check_out) {
      const checkIn = new Date(existing.check_in);
      const out = new Date();
      const hours = (out.getTime() - checkIn.getTime()) / 3600000;
      const { error } = await (supabase as any).from("attendance")
        .update({ check_out: out.toISOString(), hours_worked: Math.round(hours * 100) / 100 })
        .eq("id", existing.id);
      if (error) return toast.error(error.message);
      toast.success(`${emp.full_name} checked out`);
    } else {
      toast.info("Already checked out today");
    }
    load();
  }

  const cur = currentBranch?.currency;

  return (
    <AppLayout title="HR & Employees">
      <div className="space-y-6 max-w-7xl">
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h2 className="tracking-tight text-2xl font-bold">Human Resources</h2>
            <p className="text-sm text-muted-foreground">Staff, attendance, salaries, leave & performance.</p>
          </div>
          <Button variant="premium" onClick={() => setOpen(true)}><Plus className="w-4 h-4" /> New Employee</Button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Active Staff" value={stats.active} icon={<UsersIcon className="w-5 h-5" />} />
          <StatCard label="Present Today" value={stats.presentToday} icon={<UserCheck className="w-5 h-5" />} variant="success" />
          <StatCard label="Monthly Payroll" value={formatCurrency(stats.totalMonthly, cur)} icon={<Wallet className="w-5 h-5" />} />
          <StatCard label="Paid This Month" value={formatCurrency(monthSalaries, cur)} icon={<CalendarDays className="w-5 h-5" />} variant="success" />
        </div>

        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search name, code, position…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="w-full">
                <TabsTrigger value="active" className="flex-1">Active</TabsTrigger>
                <TabsTrigger value="inactive" className="flex-1">Inactive</TabsTrigger>
                <TabsTrigger value="all" className="flex-1">All</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Position</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Salary</TableHead>
                <TableHead>Today</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => {
                const att = todayAtt[r.id];
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">{r.code}</TableCell>
                    <TableCell className="cursor-pointer font-medium" onClick={() => navigate(`/admin/hr/${r.id}`)}>{r.full_name}</TableCell>
                    <TableCell>{r.position ?? "—"}</TableCell>
                    <TableCell>{r.department ?? "—"}</TableCell>
                    <TableCell className="font-mono">{formatCurrency(r.base_salary, cur)}</TableCell>
                    <TableCell>
                      {att?.check_out ? <Badge variant="secondary">Done · {att.hours_worked}h</Badge>
                        : att?.check_in ? <Badge>In · {new Date(att.check_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</Badge>
                        : <Badge variant="outline">—</Badge>}
                    </TableCell>
                    <TableCell><Badge variant={r.status === "active" ? "default" : "secondary"} className="capitalize">{r.status}</Badge></TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button size="sm" variant="outline" onClick={() => quickCheck(r)}>
                        {!att?.check_in ? "Check In" : !att?.check_out ? "Check Out" : "Done"}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => navigate(`/admin/hr/${r.id}`)}>Open</Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-10">No employees yet.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New Employee</DialogTitle></DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label>Full Name *</Label><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required /></div>
              <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
              <div><Label>National ID</Label><Input value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} /></div>
              <div><Label>Position</Label><Input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></div>
              <div><Label>Department</Label><Input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></div>
              <div>
                <Label>Employment Type</Label>
                <Select value={form.employment_type} onValueChange={(v) => setForm({ ...form, employment_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full_time">Full-time</SelectItem>
                    <SelectItem value="part_time">Part-time</SelectItem>
                    <SelectItem value="contract">Contract</SelectItem>
                    <SelectItem value="intern">Intern</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Hire Date</Label><Input type="date" value={form.hire_date} onChange={(e) => setForm({ ...form, hire_date: e.target.value })} /></div>
              <div><Label>Base Salary ({cur})</Label><Input type="number" step="0.01" value={form.base_salary} onChange={(e) => setForm({ ...form, base_salary: e.target.value })} /></div>
              <div>
                <Label>Pay Frequency</Label>
                <Select value={form.pay_frequency} onValueChange={(v) => setForm({ ...form, pay_frequency: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="biweekly">Bi-weekly</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Bank Name</Label><Input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} /></div>
              <div><Label>Bank Account</Label><Input value={form.bank_account} onChange={(e) => setForm({ ...form, bank_account: e.target.value })} /></div>
              <div><Label>Emergency Contact</Label><Input value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} /></div>
              <div><Label>Emergency Phone</Label><Input value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} /></div>
              <div className="col-span-2"><Label>Address</Label><Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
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
