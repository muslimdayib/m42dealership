import { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useAuth } from "@/hooks/useAuth";
import { useBranch } from "@/contexts/BranchContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isVehicleSold } from "@/lib/vehicle-status";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Clock, AlertCircle, Plus, Search, Calendar as CalendarIcon, User as UserIcon, Car as CarIcon } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format";
import { Link } from "react-router-dom";

export default function Tasks() {
  const { user, isAdmin } = useAuth();
  const { currentBranch } = useBranch();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [filterTab, setFilterTab] = useState("all");
  const [open, setOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("general");
  const [priority, setPriority] = useState("medium");
  const [assignedTo, setAssignedTo] = useState("");
  const [carId, setCarId] = useState("");
  const [dueDate, setDueDate] = useState("");

  const isFormOpen = useRef(false);
  useEffect(() => {
    isFormOpen.current = open;
  }, [open]);

  // Setup real-time with status notifications
  useEffect(() => {
    const channel = supabase
      .channel("tasks-changes")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "tasks" }, (payload) => {
        const updated = payload.new as any;
        if (updated.status === "in_progress") {
          toast({ title: `✅ Task "${updated.title}" has been started` });
        }
        if (updated.status === "done") {
          toast({ title: `🎉 Task "${updated.title}" completed!` });
        }
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["tasks"] });
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "tasks" }, () => {
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["tasks"] });
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "tasks" }, () => {
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["tasks"] });
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient, toast]);

  // Handle Type autofill
  useEffect(() => {
    if (type === "salary_payment" && !description) {
      setDescription("Process monthly salary payment.");
    }
  }, [type]);

  const { data: users = [] } = useQuery({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, email");
      if (error) throw error;
      return data;
    }
  });

  const { data: cars = [] } = useQuery({
    queryKey: ["cars", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await supabase
        .from("cars")
        .select("id, make, model, year, status")
        .eq("branch_id", currentBranch.id);
      if (error) throw error;
      return (data ?? []).filter((c) => !isVehicleSold(c.status));
    },
    enabled: !!currentBranch,
  });

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select(`
          *,
          cars(id, make, model, year)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    }
  });

  // Helper to resolve assignee name from the profiles list
  const getAssigneeName = (assignedToId: string | null) => {
    if (!assignedToId) return "Unassigned";
    const profile = users.find((u: any) => u.id === assignedToId);
    return profile ? (profile.full_name || profile.email) : "Unknown User";
  };

  const mutation = useMutation({
    mutationFn: async () => {
      if (!title) throw new Error("Title is required");
      
      const payload = {
        title,
        description,
        type,
        priority,
        assigned_to: assignedTo || null,
        assigned_by: user?.id,
        car_id: carId || null,
        due_date: dueDate || null,
        status: "pending"
      };

      const { error } = await supabase.from("tasks").insert(payload);
      if (error) {
        console.error("Supabase Insert Error (tasks):", error);
        throw error;
      }
    },
    onSuccess: () => {
      toast({ title: "Task created successfully" });
      setOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setType("general");
    setPriority("medium");
    setAssignedTo("");
    setCarId("");
    setDueDate("");
  };

  const filteredTasks = tasks.filter((t: any) => {
    if (filterTab === "my") {
      if (t.assigned_to !== user?.id) return false;
    } else if (filterTab !== "all") {
      if (t.status !== filterTab) return false;
    }

    const q = searchTerm.toLowerCase();
    if (q) {
      const tStr = `${t.title} ${t.description} ${t.type} ${t.status}`.toLowerCase();
      if (!tStr.includes(q)) return false;
    }
    return true;
  });

  const pendingCount = tasks.filter((t: any) => t.status === "pending").length;
  const inProgressCount = tasks.filter((t: any) => t.status === "in_progress").length;
  const doneCount = tasks.filter((t: any) => t.status === "done").length;

  const getTypeBadge = (t: string) => {
    switch (t) {
      case "general": return <Badge variant="secondary">General</Badge>;
      case "salary_payment": return <Badge className="bg-purple-500 hover:bg-purple-600">Salary</Badge>;
      case "hr": return <Badge className="bg-pink-500 hover:bg-pink-600">HR</Badge>;
      case "car_diagnostic": return <Badge className="bg-blue-500 hover:bg-blue-600">Diagnostic</Badge>;
      case "car_repair": return <Badge className="bg-orange-500 hover:bg-orange-600">Repair</Badge>;
      case "cleaning": return <Badge className="bg-teal-500 hover:bg-teal-600">Cleaning</Badge>;
      default: return <Badge variant="secondary">{t}</Badge>;
    }
  };

  const getPriorityBadge = (p: string) => {
    switch (p) {
      case "high": return <Badge variant="destructive">High</Badge>;
      case "medium": return <Badge className="bg-yellow-500 hover:bg-yellow-600">Medium</Badge>;
      case "low": return <Badge className="bg-green-500 hover:bg-green-600">Low</Badge>;
      default: return <Badge>{p}</Badge>;
    }
  };

  const getStatusBadge = (s: string) => {
    switch (s) {
      case "pending": return <Badge variant="secondary" className="bg-gray-200 text-gray-800">Pending</Badge>;
      case "started": return <Badge className="bg-indigo-500">Started</Badge>;
      case "in_progress": return <Badge className="bg-blue-500">In Progress</Badge>;
      case "done": return <Badge className="bg-green-500">Done</Badge>;
      case "cancelled": return <Badge variant="destructive">Cancelled</Badge>;
      default: return <Badge>{s}</Badge>;
    }
  };

  return (
    <AppLayout title="Tasks">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-3xl tracking-tight font-bold">Tasks</h2>
            <p className="text-muted-foreground">Manage workflows and assignments.</p>
          </div>
          <Dialog open={open} onOpenChange={(val) => {
            if (!val) resetForm();
            setOpen(val);
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> New Task</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Task</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Title *</label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Inspect brakes" />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Type</label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General Task</SelectItem>
                        <SelectItem value="car_diagnostic">Car Diagnostic</SelectItem>
                        <SelectItem value="car_repair">Car Repair</SelectItem>
                        <SelectItem value="cleaning">Cleaning</SelectItem>
                        <SelectItem value="hr">HR / Admin</SelectItem>
                        <SelectItem value="salary_payment">Salary Payment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Priority</label>
                    <Select value={priority} onValueChange={setPriority}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Assign To</label>
                  <Select value={assignedTo} onValueChange={setAssignedTo}>
                    <SelectTrigger><SelectValue placeholder="Select user..." /></SelectTrigger>
                    <SelectContent>
                      {users.map((u: any) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.full_name || u.email}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Related Car (Optional)</label>
                  <Select value={carId} onValueChange={setCarId}>
                    <SelectTrigger><SelectValue placeholder="Select a car..." /></SelectTrigger>
                    <SelectContent>
                      {cars.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.year} {c.make} {c.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Due Date (Optional)</label>
                  <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                
                <Button className="w-full" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                  {mutation.isPending ? "Creating..." : "Create Task"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <StatCard label="Total Tasks" value={tasks.length} icon={<CheckSquare className="w-5 h-5 text-muted-foreground" />} />
          <StatCard label="Pending" value={pendingCount} icon={<AlertCircle className="w-5 h-5 text-gray-400" />} />
          <StatCard label="In Progress" value={inProgressCount} icon={<Clock className="w-5 h-5 text-blue-500" />} />
          <StatCard label="Done" value={doneCount} icon={<CheckSquare className="w-5 h-5 text-green-500" />} />
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-card p-2 rounded-lg border border-border">
          <div className="flex space-x-1 w-full sm:w-auto overflow-x-auto pb-2 sm:pb-0">
            {["all", "my", "pending", "started", "in_progress", "done", "cancelled"].map((t) => (
              <Button
                key={t}
                variant={filterTab === t ? "default" : "ghost"}
                size="sm"
                onClick={() => setFilterTab(t)}
                className="capitalize"
              >
                {t === "my" ? "My Tasks" : t.replace("_", " ")}
              </Button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
        </div>

        {isLoading ? (
          <p className="text-muted-foreground text-center py-10">Loading tasks...</p>
        ) : filteredTasks.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-lg border border-border">
            <CheckSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4 opacity-50" />
            <p className="text-muted-foreground text-lg">No tasks found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTasks.map((t: any) => {
              const isOverdue = t.due_date && t.status !== "done" && new Date(t.due_date) < new Date();
              return (
                <Card key={t.id} className="flex flex-col hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex gap-2">
                        {getTypeBadge(t.type)}
                        {getPriorityBadge(t.priority)}
                      </div>
                      {getStatusBadge(t.status)}
                    </div>
                    <CardTitle className="text-lg leading-tight line-clamp-2">
                      <Link to={`/admin/tasks/${t.id}`} className="hover:underline">
                        {t.title}
                      </Link>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-3 text-sm">
                    {t.description && (
                      <p className="text-muted-foreground line-clamp-2">{t.description}</p>
                    )}
                    
                    <div className="space-y-2 pt-2 border-t border-border mt-auto">
                      <div className="flex items-center gap-2">
                        <UserIcon className="w-4 h-4 text-muted-foreground" />
                        <span className="truncate">
                          {getAssigneeName(t.assigned_to)}
                        </span>
                      </div>
                      
                      {t.cars && (
                        <div className="flex items-center gap-2">
                          <CarIcon className="w-4 h-4 text-muted-foreground" />
                          <span className="truncate">{t.cars.year} {t.cars.make} {t.cars.model}</span>
                        </div>
                      )}
                      
                      {t.due_date && (
                        <div className={`flex items-center gap-2 ${isOverdue ? 'text-destructive font-medium' : 'text-muted-foreground'}`}>
                          <CalendarIcon className="w-4 h-4" />
                          <span>Due: {formatDate(t.due_date)}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="pt-3 border-t border-border flex justify-end gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/admin/tasks/${t.id}`}>View Details</Link>
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
