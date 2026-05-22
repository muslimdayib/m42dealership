import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { formatCurrency, formatDate } from "@/lib/format";
import { ArrowLeft, FileDown, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { generatePayslipPDF } from "@/lib/payslip";

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentBranch } = useBranch();
  const cur = currentBranch?.currency;
  const [emp, setEmp] = useState<any>(null);
  const [tab, setTab] = useState("overview");
  const [attendance, setAttendance] = useState<any[]>([]);
  const [salaries, setSalaries] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [perf, setPerf] = useState<any[]>([]);
  const [docs, setDocs] = useState<any[]>([]);
  const [biz, setBiz] = useState<any>(null);

  // Dialogs
  const [salOpen, setSalOpen] = useState(false);
  const [salForm, setSalForm] = useState<any>(null);
  const [lvOpen, setLvOpen] = useState(false);
  const [lvForm, setLvForm] = useState<any>({ leave_type: "annual", start_date: "", end_date: "", reason: "" });
  const [perfOpen, setPerfOpen] = useState(false);
  const [perfForm, setPerfForm] = useState<any>({ note_date: new Date().toISOString().slice(0, 10), rating: 4, category: "general", title: "", body: "" });
  const [docName, setDocName] = useState("");
  const [docCat, setDocCat] = useState("contract");

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    const [e, a, s, l, p, d, b] = await Promise.all([
      (supabase as any).from("employees").select("*").eq("id", id!).maybeSingle(),
      (supabase as any).from("attendance").select("*").eq("employee_id", id!).order("work_date", { ascending: false }).limit(60),
      (supabase as any).from("salary_payments").select("*").eq("employee_id", id!).order("payment_date", { ascending: false }),
      (supabase as any).from("leave_requests").select("*").eq("employee_id", id!).order("created_at", { ascending: false }),
      (supabase as any).from("performance_notes").select("*").eq("employee_id", id!).order("note_date", { ascending: false }),
      (supabase as any).from("employee_documents").select("*").eq("employee_id", id!).order("created_at", { ascending: false }),
      supabase.from("business_settings").select("*").maybeSingle(),
    ]);
    setEmp(e.data); setAttendance(a.data ?? []); setSalaries(s.data ?? []);
    setLeaves(l.data ?? []); setPerf(p.data ?? []); setDocs(d.data ?? []); setBiz(b.data);
    if (e.data) {
      setSalForm({
        period_start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10),
        period_end: new Date().toISOString().slice(0, 10),
        basic_salary: e.data.base_salary, bonuses: 0, deductions: 0,
        payment_method: "bank", payment_date: new Date().toISOString().slice(0, 10),
        status: "paid", notes: "",
      });
    }
  }

  async function paySalary(e: React.FormEvent) {
    e.preventDefault();
    const net = Number(salForm.basic_salary || 0) + Number(salForm.bonuses || 0) - Number(salForm.deductions || 0);
    const { error } = await (supabase as any).from("salary_payments").insert({
      employee_id: id, branch_id: emp.branch_id,
      period_start: salForm.period_start, period_end: salForm.period_end,
      basic_salary: Number(salForm.basic_salary || 0),
      bonuses: Number(salForm.bonuses || 0),
      deductions: Number(salForm.deductions || 0),
      net_pay: net,
      payment_method: salForm.payment_method, payment_date: salForm.payment_date,
      status: salForm.status, notes: salForm.notes || null,
      created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Salary recorded · Business expense logged");
    setSalOpen(false); load();
  }

  function downloadPayslip(p: any) {
    if (!emp || !biz) return;
    generatePayslipPDF({
      business: { name: biz.business_name, address: biz.address, phone: biz.phone, email: biz.email, logo_url: biz.logo_url },
      employee: { code: emp.code, full_name: emp.full_name, position: emp.position, department: emp.department, bank_account: emp.bank_account },
      payment: { ...p },
      currency: cur || "USD",
    });
  }

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    if (!lvForm.start_date || !lvForm.end_date) return toast.error("Dates required");
    const days = Math.max(1, Math.round((new Date(lvForm.end_date).getTime() - new Date(lvForm.start_date).getTime()) / 86400000) + 1);
    const { error } = await (supabase as any).from("leave_requests").insert({
      employee_id: id, branch_id: emp.branch_id,
      leave_type: lvForm.leave_type, start_date: lvForm.start_date, end_date: lvForm.end_date,
      days, reason: lvForm.reason || null, status: "pending", created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Leave request submitted");
    setLvOpen(false); setLvForm({ leave_type: "annual", start_date: "", end_date: "", reason: "" }); load();
  }

  async function decideLeave(lv: any, status: "approved" | "rejected") {
    const { error } = await (supabase as any).from("leave_requests")
      .update({ status, approved_by: user?.id, approved_at: new Date().toISOString() })
      .eq("id", lv.id);
    if (error) return toast.error(error.message);
    toast.success(`Leave ${status}`); load();
  }

  async function addPerf(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await (supabase as any).from("performance_notes").insert({
      employee_id: id, branch_id: emp.branch_id,
      note_date: perfForm.note_date, rating: Number(perfForm.rating), category: perfForm.category,
      title: perfForm.title, body: perfForm.body || null, created_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Note added"); setPerfOpen(false);
    setPerfForm({ note_date: new Date().toISOString().slice(0, 10), rating: 4, category: "general", title: "", body: "" });
    load();
  }

  async function uploadDoc(file: File) {
    if (!file || !docName) return toast.error("Name required");
    const path = `${id}/${Date.now()}-${file.name}`;
    const { error: uerr } = await supabase.storage.from("employee-docs").upload(path, file);
    if (uerr) return toast.error(uerr.message);
    const { error } = await (supabase as any).from("employee_documents").insert({
      employee_id: id, branch_id: emp.branch_id,
      name: docName, category: docCat, storage_path: path,
      mime_type: file.type, size_bytes: file.size, uploaded_by: user?.id ?? null,
    });
    if (error) return toast.error(error.message);
    toast.success("Document uploaded"); setDocName(""); load();
  }

  async function downloadDoc(d: any) {
    const { data, error } = await supabase.storage.from("employee-docs").createSignedUrl(d.storage_path, 60);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  }

  async function deleteDoc(d: any) {
    if (!confirm("Delete document?")) return;
    await supabase.storage.from("employee-docs").remove([d.storage_path]);
    await (supabase as any).from("employee_documents").delete().eq("id", d.id);
    load();
  }

  if (!emp) return <AppLayout title="Employee"><div className="p-8 text-muted-foreground">Loading…</div></AppLayout>;

  return (
    <AppLayout title={emp.full_name}>
      <div className="space-y-6 max-w-7xl">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/hr")}><ArrowLeft className="w-4 h-4" /> Back</Button>

        <Card className="p-6">
          <div className="flex justify-between items-start flex-wrap gap-4">
            <div>
              <p className="font-mono text-xs text-muted-foreground">{emp.code}</p>
              <h2 className="tracking-tight text-2xl font-bold">{emp.full_name}</h2>
              <p className="text-muted-foreground">{emp.position ?? "—"} · {emp.department ?? "—"}</p>
              <div className="flex gap-2 mt-2">
                <Badge variant={emp.status === "active" ? "default" : "secondary"} className="capitalize">{emp.status}</Badge>
                <Badge variant="outline" className="capitalize">{emp.employment_type.replace("_", " ")}</Badge>
                <Badge variant="outline">Hired {formatDate(emp.hire_date)}</Badge>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Base Salary ({emp.pay_frequency})</p>
              <p className="text-2xl font-bold tracking-tight text-primary">{formatCurrency(emp.base_salary, cur)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 text-sm">
            <div><p className="text-xs text-muted-foreground">Email</p><p>{emp.email ?? "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">Phone</p><p>{emp.phone ?? "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">National ID</p><p>{emp.national_id ?? "—"}</p></div>
            <div><p className="text-xs text-muted-foreground">Bank</p><p>{emp.bank_name ?? "—"} {emp.bank_account ? `· ${emp.bank_account}` : ""}</p></div>
          </div>
        </Card>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="salary">Salary</TabsTrigger>
            <TabsTrigger value="leave">Leave</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="documents">Documents</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-4 space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              <Card className="p-4"><p className="text-xs text-muted-foreground">Attendance days (60d)</p><p className="text-2xl font-bold">{attendance.length}</p></Card>
              <Card className="p-4"><p className="text-xs text-muted-foreground">Salaries paid</p><p className="text-2xl font-bold">{salaries.length}</p></Card>
              <Card className="p-4"><p className="text-xs text-muted-foreground">Leave requests</p><p className="text-2xl font-bold">{leaves.length}</p></Card>
            </div>
          </TabsContent>

          <TabsContent value="attendance" className="mt-4">
            <Card className="overflow-hidden">
              <Table>
                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Check In</TableHead><TableHead>Check Out</TableHead><TableHead>Hours</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                <TableBody>
                  {attendance.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>{formatDate(a.work_date)}</TableCell>
                      <TableCell>{a.check_in ? new Date(a.check_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</TableCell>
                      <TableCell>{a.check_out ? new Date(a.check_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—"}</TableCell>
                      <TableCell className="font-mono">{a.hours_worked ?? "—"}</TableCell>
                      <TableCell><Badge variant="outline" className="capitalize">{a.status}</Badge></TableCell>
                    </TableRow>
                  ))}
                  {attendance.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No attendance records.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="salary" className="mt-4 space-y-4">
            <div className="flex justify-end"><Button variant="premium" onClick={() => setSalOpen(true)}><Plus className="w-4 h-4" /> Pay Salary</Button></div>
            <Card className="overflow-hidden">
              <Table>
                <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Period</TableHead><TableHead>Basic</TableHead><TableHead>Bonus</TableHead><TableHead>Deduct</TableHead><TableHead>Net</TableHead><TableHead>Paid</TableHead><TableHead className="text-right">Payslip</TableHead></TableRow></TableHeader>
                <TableBody>
                  {salaries.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.code}</TableCell>
                      <TableCell>{formatDate(s.period_start)} → {formatDate(s.period_end)}</TableCell>
                      <TableCell className="font-mono">{formatCurrency(s.basic_salary, cur)}</TableCell>
                      <TableCell className="font-mono">{formatCurrency(s.bonuses, cur)}</TableCell>
                      <TableCell className="font-mono">{formatCurrency(s.deductions, cur)}</TableCell>
                      <TableCell className="font-mono font-bold text-primary">{formatCurrency(s.net_pay, cur)}</TableCell>
                      <TableCell>{formatDate(s.payment_date)}</TableCell>
                      <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => downloadPayslip(s)}><FileDown className="w-3 h-3" /> PDF</Button></TableCell>
                    </TableRow>
                  ))}
                  {salaries.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No salary payments yet.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="leave" className="mt-4 space-y-4">
            <div className="flex justify-end"><Button variant="premium" onClick={() => setLvOpen(true)}><Plus className="w-4 h-4" /> Request Leave</Button></div>
            <Card className="overflow-hidden">
              <Table>
                <TableHeader><TableRow><TableHead>Type</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead>Days</TableHead><TableHead>Reason</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                <TableBody>
                  {leaves.map((l) => (
                    <TableRow key={l.id}>
                      <TableCell className="capitalize">{l.leave_type}</TableCell>
                      <TableCell>{formatDate(l.start_date)}</TableCell>
                      <TableCell>{formatDate(l.end_date)}</TableCell>
                      <TableCell>{l.days}</TableCell>
                      <TableCell className="max-w-xs truncate">{l.reason ?? "—"}</TableCell>
                      <TableCell><Badge variant={l.status === "approved" ? "default" : l.status === "rejected" ? "destructive" : "secondary"} className="capitalize">{l.status}</Badge></TableCell>
                      <TableCell className="text-right space-x-1">
                        {l.status === "pending" && <>
                          <Button size="sm" variant="outline" onClick={() => decideLeave(l, "approved")}>Approve</Button>
                          <Button size="sm" variant="ghost" onClick={() => decideLeave(l, "rejected")}>Reject</Button>
                        </>}
                      </TableCell>
                    </TableRow>
                  ))}
                  {leaves.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No leave requests.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="performance" className="mt-4 space-y-4">
            <div className="flex justify-end"><Button variant="premium" onClick={() => setPerfOpen(true)}><Plus className="w-4 h-4" /> Add Note</Button></div>
            <div className="space-y-3">
              {perf.map((n) => (
                <Card key={n.id} className="p-4">
                  <div className="flex justify-between">
                    <div>
                      <p className="font-semibold">{n.title} <Badge variant="outline" className="ml-2">{"★".repeat(n.rating || 0)}</Badge></p>
                      <p className="text-xs text-muted-foreground">{formatDate(n.note_date)} · {n.category}</p>
                    </div>
                  </div>
                  {n.body && <p className="text-sm mt-2 whitespace-pre-wrap">{n.body}</p>}
                </Card>
              ))}
              {perf.length === 0 && <p className="text-center text-muted-foreground py-8">No performance notes.</p>}
            </div>
          </TabsContent>

          <TabsContent value="documents" className="mt-4 space-y-4">
            <Card className="p-4">
              <div className="grid md:grid-cols-4 gap-3 items-end">
                <div><Label>Document Name</Label><Input value={docName} onChange={(e) => setDocName(e.target.value)} placeholder="Contract 2026" /></div>
                <div>
                  <Label>Category</Label>
                  <Select value={docCat} onValueChange={setDocCat}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="contract">Contract</SelectItem>
                      <SelectItem value="id">ID / Passport</SelectItem>
                      <SelectItem value="certificate">Certificate</SelectItem>
                      <SelectItem value="cv">CV / Resume</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="md:col-span-2">
                  <Label>File</Label>
                  <Input type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDoc(f); }} />
                </div>
              </div>
            </Card>
            <Card className="overflow-hidden">
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Category</TableHead><TableHead>Uploaded</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                <TableBody>
                  {docs.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>{d.name}</TableCell>
                      <TableCell className="capitalize">{d.category}</TableCell>
                      <TableCell>{formatDate(d.created_at)}</TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button size="sm" variant="outline" onClick={() => downloadDoc(d)}>Open</Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteDoc(d)}><Trash2 className="w-3 h-3" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {docs.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No documents.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Salary dialog */}
      <Dialog open={salOpen} onOpenChange={setSalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Pay Salary</DialogTitle></DialogHeader>
          {salForm && <form onSubmit={paySalary} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Period Start</Label><Input type="date" value={salForm.period_start} onChange={(e) => setSalForm({ ...salForm, period_start: e.target.value })} /></div>
              <div><Label>Period End</Label><Input type="date" value={salForm.period_end} onChange={(e) => setSalForm({ ...salForm, period_end: e.target.value })} /></div>
              <div><Label>Basic ({cur})</Label><Input type="number" step="0.01" value={salForm.basic_salary} onChange={(e) => setSalForm({ ...salForm, basic_salary: e.target.value })} /></div>
              <div><Label>Bonuses</Label><Input type="number" step="0.01" value={salForm.bonuses} onChange={(e) => setSalForm({ ...salForm, bonuses: e.target.value })} /></div>
              <div><Label>Deductions</Label><Input type="number" step="0.01" value={salForm.deductions} onChange={(e) => setSalForm({ ...salForm, deductions: e.target.value })} /></div>
              <div><Label>Payment Date</Label><Input type="date" value={salForm.payment_date} onChange={(e) => setSalForm({ ...salForm, payment_date: e.target.value })} /></div>
              <div>
                <Label>Method</Label>
                <Select value={salForm.payment_method} onValueChange={(v) => setSalForm({ ...salForm, payment_method: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank">Bank Transfer</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="mobile_money">Mobile Money</SelectItem>
                    <SelectItem value="cheque">Cheque</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={salForm.status} onValueChange={(v) => setSalForm({ ...salForm, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Paid</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2"><Label>Notes</Label><Textarea value={salForm.notes} onChange={(e) => setSalForm({ ...salForm, notes: e.target.value })} /></div>
              <div className="col-span-2 p-3 rounded-md bg-muted text-sm">
                Net Pay: <span className="font-bold font-mono text-primary">{formatCurrency(Number(salForm.basic_salary || 0) + Number(salForm.bonuses || 0) - Number(salForm.deductions || 0), cur)}</span>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">Record Payment</Button>
            </DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>

      {/* Leave dialog */}
      <Dialog open={lvOpen} onOpenChange={setLvOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Request Leave</DialogTitle></DialogHeader>
          <form onSubmit={submitLeave} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label>Type</Label>
                <Select value={lvForm.leave_type} onValueChange={(v) => setLvForm({ ...lvForm, leave_type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="annual">Annual</SelectItem>
                    <SelectItem value="sick">Sick</SelectItem>
                    <SelectItem value="unpaid">Unpaid</SelectItem>
                    <SelectItem value="maternity">Maternity</SelectItem>
                    <SelectItem value="bereavement">Bereavement</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>From</Label><Input type="date" value={lvForm.start_date} onChange={(e) => setLvForm({ ...lvForm, start_date: e.target.value })} required /></div>
              <div><Label>To</Label><Input type="date" value={lvForm.end_date} onChange={(e) => setLvForm({ ...lvForm, end_date: e.target.value })} required /></div>
              <div className="col-span-2"><Label>Reason</Label><Textarea value={lvForm.reason} onChange={(e) => setLvForm({ ...lvForm, reason: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setLvOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">Submit</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Performance dialog */}
      <Dialog open={perfOpen} onOpenChange={setPerfOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Performance Note</DialogTitle></DialogHeader>
          <form onSubmit={addPerf} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Date</Label><Input type="date" value={perfForm.note_date} onChange={(e) => setPerfForm({ ...perfForm, note_date: e.target.value })} /></div>
              <div><Label>Rating (1-5)</Label><Input type="number" min={1} max={5} value={perfForm.rating} onChange={(e) => setPerfForm({ ...perfForm, rating: e.target.value })} /></div>
              <div className="col-span-2">
                <Label>Category</Label>
                <Select value={perfForm.category} onValueChange={(v) => setPerfForm({ ...perfForm, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="commendation">Commendation</SelectItem>
                    <SelectItem value="warning">Warning</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2"><Label>Title</Label><Input value={perfForm.title} onChange={(e) => setPerfForm({ ...perfForm, title: e.target.value })} required /></div>
              <div className="col-span-2"><Label>Body</Label><Textarea rows={4} value={perfForm.body} onChange={(e) => setPerfForm({ ...perfForm, body: e.target.value })} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPerfOpen(false)}>Cancel</Button>
              <Button type="submit" variant="premium">Save</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
