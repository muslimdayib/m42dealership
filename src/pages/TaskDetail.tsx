import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format";
import { 
  ArrowLeft, CheckCircle, Clock, XCircle, MessageSquare, Send, Calendar,
  User, Car as CarIcon, AlertTriangle, Play, ShieldAlert, DollarSign
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function TaskDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { currentBranch } = useBranch();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [commentText, setCommentText] = useState("");
  
  // Automations Dialog State
  const [diagOpen, setDiagOpen] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);

  // Diagnostic form state
  const [diagIssue, setDiagIssue] = useState("Other");
  const [diagSeverity, setDiagSeverity] = useState("minor");
  const [diagNotes, setDiagNotes] = useState("");
  const [repairAssignee, setRepairAssignee] = useState("");

  // Salary form state
  const [salEmployee, setSalEmployee] = useState("");
  const [salAmount, setSalAmount] = useState("");
  const [salNotes, setSalNotes] = useState("");

  const isFormOpen = useRef(false);
  useEffect(() => {
    isFormOpen.current = diagOpen || salaryOpen;
  }, [diagOpen, salaryOpen]);

  // Realtime updates for comments
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`task-${id}-comments`)
      .on("postgres_changes", { event: "*", schema: "public", table: "task_comments", filter: `task_id=eq.${id}` }, () => {
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["task_comments", id] });
        }
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `id=eq.${id}` }, () => {
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["task", id] });
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, queryClient]);

  const { data: task, isLoading } = useQuery({
    queryKey: ["task", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select(`
          *,
          assignee:profiles!tasks_assigned_to_fkey(id, full_name, email),
          assigner:profiles!tasks_assigned_by_fkey(id, full_name, email),
          cars(id, make, model, year, branch_id)
        `)
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: comments = [] } = useQuery({
    queryKey: ["task_comments", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("task_comments")
        .select(`*, profiles(id, full_name, email)`)
        .eq("task_id", id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  const { data: users = [] } = useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, email");
      if (error) throw error;
      return data;
    }
  });

  const { data: employees = [] } = useQuery({
    queryKey: ["employees", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await (supabase as any)
        .from("employees")
        .select("id, full_name, base_salary")
        .eq("branch_id", currentBranch.id)
        .eq("status", "active");
      if (error) throw error;
      return data;
    },
    enabled: !!currentBranch,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      const payload: any = { status: newStatus };
      if (newStatus === "done") {
        payload.completed_at = new Date().toISOString();
      } else if (newStatus === "started" || newStatus === "in_progress") {
        payload.started_at = new Date().toISOString();
      }
      const { error } = await supabase.from("tasks").update(payload).eq("id", id);
      if (error) throw error;
      
      // Add activity comment
      await supabase.from("task_comments").insert({
        task_id: id,
        user_id: user?.id,
        message: `Task status changed to ${newStatus.replace("_", " ")}`
      });

      return newStatus;
    },
    onSuccess: (newStatus) => {
      queryClient.invalidateQueries({ queryKey: ["task", id] });
      toast({ title: "Status updated" });

      if (newStatus === "done") {
        if (task?.type === "car_diagnostic") setDiagOpen(true);
        if (task?.type === "salary_payment") setSalaryOpen(true);
      }
    }
  });

  const addCommentMutation = useMutation({
    mutationFn: async () => {
      if (!commentText.trim()) return;
      const { error } = await supabase.from("task_comments").insert({
        task_id: id,
        user_id: user?.id,
        message: commentText.trim()
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ["task_comments", id] });
    }
  });

  const diagnosticWorkflowMutation = useMutation({
    mutationFn: async () => {
      if (!task?.car_id) throw new Error("No car associated with this task.");

      // 1. Log diagnostic
      const { error: diagErr } = await supabase.from("car_diagnostics").insert({
        car_id: task.car_id,
        issue: diagIssue,
        severity: diagSeverity,
        stage: "Post Inspection",
        notes: diagNotes
      });
      if (diagErr) throw diagErr;

      // 2. Create repair task
      const priorityMap: any = { minor: "low", medium: "medium", major: "high" };
      const { error: taskErr } = await supabase.from("tasks").insert({
        title: `Fix: ${diagIssue} on ${task.cars.year} ${task.cars.make}`,
        description: `Automated repair task created from diagnostic. Notes: ${diagNotes}`,
        type: "car_repair",
        priority: priorityMap[diagSeverity] || "medium",
        status: "pending",
        assigned_to: repairAssignee || null,
        assigned_by: user?.id,
        car_id: task.car_id
      });
      if (taskErr) throw taskErr;
    },
    onSuccess: () => {
      toast({ title: "Workflow complete", description: "Diagnostic logged and repair task created." });
      setDiagOpen(false);
    },
    onError: (e: any) => toast({ title: "Workflow error", description: e.message, variant: "destructive" })
  });

  const salaryWorkflowMutation = useMutation({
    mutationFn: async () => {
      if (!salEmployee || !salAmount) throw new Error("Please fill in employee and amount.");
      
      const { error } = await (supabase as any).from("salary_payments").insert({
        employee_id: salEmployee,
        branch_id: currentBranch?.id,
        period_start: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
        period_end: new Date().toISOString(),
        basic_salary: Number(salAmount),
        net_pay: Number(salAmount),
        payment_method: "cash",
        payment_date: new Date().toISOString(),
        status: "paid",
        notes: salNotes,
        created_by: user?.id
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Salary logged", description: "Payment recorded in HR module." });
      setSalaryOpen(false);
    },
    onError: (e: any) => toast({ title: "Workflow error", description: e.message, variant: "destructive" })
  });

  if (isLoading || !task) {
    return <AppLayout title="Task Detail"><div className="p-8 text-center text-muted-foreground">Loading task...</div></AppLayout>;
  }

  const isAssignedToMe = task.assigned_to === user?.id;
  const canUpdate = isAssignedToMe || isAdmin;

  return (
    <AppLayout title="Task Details">
      <div className="space-y-6 max-w-5xl mx-auto">
        <Button variant="ghost" size="sm" onClick={() => navigate("/admin/tasks")} className="mb-2">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Tasks
        </Button>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardHeader className="pb-4">
                <div className="flex justify-between items-start mb-2">
                  <Badge variant="secondary" className="uppercase tracking-wide text-[10px]">{task.type.replace("_", " ")}</Badge>
                  {task.status === "pending" && <Badge variant="secondary">Pending</Badge>}
                  {task.status === "started" && <Badge className="bg-indigo-500">Started</Badge>}
                  {task.status === "in_progress" && <Badge className="bg-blue-500">In Progress</Badge>}
                  {task.status === "done" && <Badge className="bg-green-500">Done</Badge>}
                  {task.status === "cancelled" && <Badge variant="destructive">Cancelled</Badge>}
                </div>
                <CardTitle className="text-2xl tracking-tight">{task.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {task.description && (
                  <div className="text-muted-foreground whitespace-pre-wrap">{task.description}</div>
                )}
                
                <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-border">
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1"><User className="w-4 h-4" /> Assigned To</p>
                    <p>{task.assignee ? (task.assignee.full_name || task.assignee.email) : "Unassigned"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1"><User className="w-4 h-4" /> Created By</p>
                    <p>{task.assigner ? (task.assigner.full_name || task.assigner.email) : "System"}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-muted-foreground flex items-center gap-1"><AlertTriangle className="w-4 h-4" /> Priority</p>
                    <p className="capitalize">{task.priority}</p>
                  </div>
                  {task.due_date && (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-muted-foreground flex items-center gap-1"><Calendar className="w-4 h-4" /> Due Date</p>
                      <p>{formatDate(task.due_date)}</p>
                    </div>
                  )}
                  {task.cars && (
                    <div className="space-y-1 col-span-2">
                      <p className="text-sm font-medium text-muted-foreground flex items-center gap-1"><CarIcon className="w-4 h-4" /> Related Car</p>
                      <p>{task.cars.year} {task.cars.make} {task.cars.model}</p>
                    </div>
                  )}
                </div>

                {canUpdate && task.status !== "done" && task.status !== "cancelled" && (
                  <div className="flex flex-wrap gap-2 pt-6 border-t border-border mt-6">
                    {task.status === "pending" && (
                      <Button onClick={() => updateStatusMutation.mutate("started")} className="bg-indigo-600 hover:bg-indigo-700">
                        <Play className="w-4 h-4 mr-2" /> Start Task
                      </Button>
                    )}
                    {task.status === "started" && (
                      <Button onClick={() => updateStatusMutation.mutate("in_progress")} className="bg-blue-600 hover:bg-blue-700">
                        <Play className="w-4 h-4 mr-2" /> Mark In Progress
                      </Button>
                    )}
                    {(task.status === "started" || task.status === "in_progress") && (
                      <Button onClick={() => updateStatusMutation.mutate("done")} className="bg-green-600 hover:bg-green-700">
                        <CheckCircle className="w-4 h-4 mr-2" /> Mark Done
                      </Button>
                    )}
                    {isAdmin && (
                      <Button variant="destructive" onClick={() => { if(confirm("Cancel task?")) updateStatusMutation.mutate("cancelled"); }}>
                        <XCircle className="w-4 h-4 mr-2" /> Cancel
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" /> Comments & Activity
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                  {comments.map((c: any) => (
                    <div key={c.id} className={`flex flex-col ${c.message.startsWith('Task status') ? 'items-center opacity-70' : 'items-start'}`}>
                      {c.message.startsWith('Task status') ? (
                        <Badge variant="outline" className="text-xs font-normal">
                          {c.message} · {formatDate(c.created_at)}
                        </Badge>
                      ) : (
                        <div className="bg-muted p-3 rounded-lg w-full max-w-[85%]">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-semibold">{c.profiles?.full_name || c.profiles?.email}</span>
                            <span className="text-[10px] text-muted-foreground">{formatDate(c.created_at)}</span>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">{c.message}</p>
                        </div>
                      )}
                    </div>
                  ))}
                  {comments.length === 0 && <p className="text-sm text-muted-foreground text-center">No activity yet.</p>}
                </div>
                
                <div className="flex gap-2 pt-4">
                  <Textarea 
                    placeholder="Type a comment..." 
                    value={commentText} 
                    onChange={(e) => setCommentText(e.target.value)}
                    className="min-h-[80px]"
                  />
                  <Button 
                    className="h-auto" 
                    onClick={() => addCommentMutation.mutate()}
                    disabled={!commentText.trim() || addCommentMutation.isPending}
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
          
          <div className="space-y-6">
            {task.type === "car_diagnostic" && task.status === "done" && (
              <Card className="border-blue-500/50 bg-blue-500/10">
                <CardContent className="p-4 flex flex-col items-center text-center space-y-3">
                  <ShieldAlert className="w-8 h-8 text-blue-500" />
                  <div>
                    <h4 className="font-semibold text-blue-500 mb-1">Diagnostic Complete</h4>
                    <p className="text-sm text-muted-foreground">Did you find any problems during the inspection?</p>
                  </div>
                  <Button onClick={() => setDiagOpen(true)} className="w-full bg-blue-600 hover:bg-blue-700">
                    Log Problems Found
                  </Button>
                </CardContent>
              </Card>
            )}

            {task.type === "salary_payment" && task.status === "done" && (
              <Card className="border-purple-500/50 bg-purple-500/10">
                <CardContent className="p-4 flex flex-col items-center text-center space-y-3">
                  <DollarSign className="w-8 h-8 text-purple-500" />
                  <div>
                    <h4 className="font-semibold text-purple-500 mb-1">Payment Pending Log</h4>
                    <p className="text-sm text-muted-foreground">Log the completed salary payment to HR.</p>
                  </div>
                  <Button onClick={() => setSalaryOpen(true)} className="w-full bg-purple-600 hover:bg-purple-700">
                    Confirm Salary Payment
                  </Button>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="py-4">
                <CardTitle className="text-base">Task Meta</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Created</span>
                  <span>{formatDate(task.created_at)}</span>
                </div>
                {task.started_at && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Started</span>
                    <span>{formatDate(task.started_at)}</span>
                  </div>
                )}
                {task.completed_at && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Completed</span>
                    <span>{formatDate(task.completed_at)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">ID</span>
                  <span className="font-mono text-xs">{task.id.slice(0,8)}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Diagnostic Automation Dialog */}
        <Dialog open={diagOpen} onOpenChange={setDiagOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Log Car Diagnostic Issues</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <p className="text-sm text-muted-foreground mb-4">
                Logging an issue will automatically create a Repair task for this car.
              </p>
              <div className="space-y-2">
                <label className="text-sm font-medium">Issue Description *</label>
                <Input value={diagIssue} onChange={(e) => setDiagIssue(e.target.value)} placeholder="e.g. Broken AC compressor" />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Severity</label>
                <Select value={diagSeverity} onValueChange={setDiagSeverity}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minor">Minor</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="major">Major (Creates High Priority Repair)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Assign Repair Task To (Optional)</label>
                <Select value={repairAssignee} onValueChange={setRepairAssignee}>
                  <SelectTrigger><SelectValue placeholder="Select technician..." /></SelectTrigger>
                  <SelectContent>
                    {users.map((u: any) => (
                      <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Notes</label>
                <Textarea value={diagNotes} onChange={(e) => setDiagNotes(e.target.value)} />
              </div>
              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => setDiagOpen(false)}>Cancel (No Issues)</Button>
                <Button 
                  onClick={() => diagnosticWorkflowMutation.mutate()} 
                  disabled={!diagIssue || diagnosticWorkflowMutation.isPending}
                >
                  {diagnosticWorkflowMutation.isPending ? "Processing..." : "Save & Create Repair Task"}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* Salary Automation Dialog */}
        <Dialog open={salaryOpen} onOpenChange={setSalaryOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirm Salary Payment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Employee</label>
                <Select value={salEmployee} onValueChange={(val) => {
                  setSalEmployee(val);
                  const emp = employees.find((e: any) => e.id === val);
                  if (emp) setSalAmount(emp.base_salary?.toString() || "");
                }}>
                  <SelectTrigger><SelectValue placeholder="Select employee..." /></SelectTrigger>
                  <SelectContent>
                    {employees.map((e: any) => (
                      <SelectItem key={e.id} value={e.id}>{e.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Amount Paid</label>
                <Input type="number" value={salAmount} onChange={(e) => setSalAmount(e.target.value)} />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Notes</label>
                <Textarea value={salNotes} onChange={(e) => setSalNotes(e.target.value)} placeholder="Month of..." />
              </div>
              <DialogFooter className="mt-4">
                <Button variant="outline" onClick={() => setSalaryOpen(false)}>Cancel</Button>
                <Button 
                  onClick={() => salaryWorkflowMutation.mutate()} 
                  disabled={!salEmployee || !salAmount || salaryWorkflowMutation.isPending}
                >
                  Log Payment
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

      </div>
    </AppLayout>
  );
}
