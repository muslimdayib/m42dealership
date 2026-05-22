import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useBranch } from "@/contexts/BranchContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, ShieldAlert, AlertTriangle, AlertCircle, Info } from "lucide-react";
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
import { isVehicleSold, SOLD_VEHICLE_ERROR } from "@/lib/vehicle-status";

const COMMON_ISSUES = [
  "ABS Light",
  "Check Engine",
  "Airbag Warning",
  "Transmission Issues",
  "Engine Noise",
  "Accident Damage",
  "Flood Damage",
  "Suspension Issues",
  "Electrical Issues",
  "Other"
];

export default function Diagnostics() {
  const { currentBranch } = useBranch();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [open, setOpen] = useState(false);

  // Form state
  const [carId, setCarId] = useState("");
  const [issue, setIssue] = useState("");
  const [otherIssue, setOtherIssue] = useState("");
  const [severity, setSeverity] = useState("minor");
  const [stage, setStage] = useState("Post Inspection");
  const [notes, setNotes] = useState("");

  const { data: cars = [] } = useQuery({
    queryKey: ["cars", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await supabase
        .from("cars")
        .select("id, make, model, year, status")
        .eq("branch_id", currentBranch.id);
      if (error) throw error;
      // Only show cars that are NOT sold/delivered
      return (data ?? []).filter((c) => !isVehicleSold(c.status));
    },
    enabled: !!currentBranch,
  });

  const { data: diagnostics = [], isLoading } = useQuery({
    queryKey: ["diagnostics", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await supabase
        .from("car_diagnostics")
        .select(`
          id, issue, severity, stage, notes, created_at,
          cars!inner(id, make, model, year, branch_id)
        `)
        .eq("cars.branch_id", currentBranch.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!currentBranch,
  });

  const mutation = useMutation({
    mutationFn: async () => {
      const finalIssue = issue === "Other" ? otherIssue : issue;
      if (!carId || !finalIssue) throw new Error("Please fill all required fields");
      // Guard against sold/delivered vehicles
      const selectedCar = cars.find((c) => c.id === carId);
      if (selectedCar && isVehicleSold((selectedCar as any).status)) throw new Error(SOLD_VEHICLE_ERROR);
      
      const { error } = await supabase.from("car_diagnostics").insert({
        car_id: carId,
        issue: finalIssue,
        severity,
        stage,
        notes
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["diagnostics"] });
      toast({ title: "Diagnostic saved", description: "The issue has been logged successfully." });
      setOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  const resetForm = () => {
    setCarId("");
    setIssue("");
    setOtherIssue("");
    setSeverity("minor");
    setStage("Post Inspection");
    setNotes("");
  };

  const filtered = diagnostics.filter((d: any) => {
    const carName = `${d.cars.year} ${d.cars.make} ${d.cars.model}`.toLowerCase();
    const q = searchTerm.toLowerCase();
    return carName.includes(q) || (d.issue || "").toLowerCase().includes(q);
  });

  const majorCount = diagnostics.filter((d: any) => d.severity === "major").length;
  const mediumCount = diagnostics.filter((d: any) => d.severity === "medium").length;
  const minorCount = diagnostics.filter((d: any) => d.severity === "minor").length;

  const getSeverityBadge = (sev: string) => {
    switch (sev) {
      case "major": return <Badge variant="destructive" className="bg-red-500">Major</Badge>;
      case "medium": return <Badge className="bg-orange-500 hover:bg-orange-600">Medium</Badge>;
      case "minor": return <Badge className="bg-yellow-500 hover:bg-yellow-600">Minor</Badge>;
      default: return <Badge>{sev}</Badge>;
    }
  };

  return (
    <AppLayout title="Car Diagnostics">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-3xl tracking-tight font-bold">Car Diagnostics</h2>
            <p className="text-muted-foreground">Track hidden problems found in inventory.</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={resetForm}><Plus className="w-4 h-4 mr-2" /> Log Diagnostic</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Log Car Diagnostic</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Car</label>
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
                  <label className="text-sm font-medium">Issue</label>
                  <Select value={issue} onValueChange={setIssue}>
                    <SelectTrigger><SelectValue placeholder="Select an issue..." /></SelectTrigger>
                    <SelectContent>
                      {COMMON_ISSUES.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  {issue === "Other" && (
                    <Input 
                      placeholder="Specify the issue..." 
                      value={otherIssue} 
                      onChange={(e) => setOtherIssue(e.target.value)} 
                      className="mt-2"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Severity</label>
                    <Select value={severity} onValueChange={setSeverity}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="minor">Minor</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="major">Major</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Stage</label>
                    <Select value={stage} onValueChange={setStage}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Pre-Purchase (Auction)">Pre-Purchase (Auction)</SelectItem>
                        <SelectItem value="Post Inspection">Post Inspection</SelectItem>
                        <SelectItem value="During Repair">During Repair</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional details..." />
                </div>
                <Button className="w-full" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                  {mutation.isPending ? "Saving..." : "Save Diagnostic"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Records" value={diagnostics.length} icon={<ShieldAlert className="w-5 h-5" />} />
          <StatCard label="Major Issues" value={majorCount} icon={<AlertTriangle className="w-5 h-5" />} variant="destructive" />
          <StatCard label="Medium Issues" value={mediumCount} icon={<AlertCircle className="w-5 h-5" />} variant="warning" />
          <StatCard label="Minor Issues" value={minorCount} icon={<Info className="w-5 h-5" />} />
        </div>

        <Card className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by car or issue..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="rounded-md border border-border">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Car</th>
                  <th className="px-4 py-3 font-medium">Issue</th>
                  <th className="px-4 py-3 font-medium">Severity</th>
                  <th className="px-4 py-3 font-medium">Stage</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Loading diagnostics...</td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No diagnostics found</td></tr>
                ) : (
                  filtered.map((d: any) => (
                    <tr key={d.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3 font-medium">{d.cars.year} {d.cars.make} {d.cars.model}</td>
                      <td className="px-4 py-3">
                        <div>
                          <span>{d.issue}</span>
                          {d.notes && <p className="text-xs text-muted-foreground truncate max-w-xs">{d.notes}</p>}
                        </div>
                      </td>
                      <td className="px-4 py-3">{getSeverityBadge(d.severity)}</td>
                      <td className="px-4 py-3"><Badge variant="outline">{d.stage}</Badge></td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatDate(d.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
