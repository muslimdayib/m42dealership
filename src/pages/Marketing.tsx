import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useBranch } from "@/contexts/BranchContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Megaphone, Users, DollarSign, ExternalLink, Edit2, Trash2 } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/format";

const PLATFORMS = [
  "Facebook Marketplace",
  "WhatsApp",
  "Instagram",
  "Website",
  "Telegram",
  "Local Ad",
  "Other"
];

export default function Marketing() {
  const { currentBranch } = useBranch();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [carId, setCarId] = useState("");
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [askingPrice, setAskingPrice] = useState("");
  const [leadsCount, setLeadsCount] = useState("0");
  const [status, setStatus] = useState("Active");
  const [listingUrl, setListingUrl] = useState("");
  const [notes, setNotes] = useState("");

  const { data: cars = [] } = useQuery({
    queryKey: ["cars", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await supabase
        .from("cars")
        .select("id, make, model, year")
        .eq("branch_id", currentBranch.id);
      if (error) throw error;
      return data;
    },
    enabled: !!currentBranch,
  });

  const { data: listings = [], isLoading } = useQuery({
    queryKey: ["marketing_listings", currentBranch?.id],
    queryFn: async () => {
      if (!currentBranch) return [];
      const { data, error } = await supabase
        .from("marketing_listings")
        .select(`
          *,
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
      if (!carId) throw new Error("Please select a car");
      
      const payload = {
        car_id: carId,
        platform: platforms.join(", "),
        asking_price: Number(askingPrice) || 0,
        leads_generated: Number(leadsCount) || 0,
        status,
        listing_url: listingUrl
      };

      if (editingId) {
        const { error } = await supabase.from("marketing_listings").update(payload).eq("id", editingId);
        if (error) {
          console.error("Supabase Update Error (marketing_listings):", error);
          throw error;
        }
      } else {
        const { error } = await supabase.from("marketing_listings").insert(payload);
        if (error) {
          console.error("Supabase Insert Error (marketing_listings):", error);
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["marketing_listings"] });
      toast({ title: editingId ? "Listing updated" : "Listing added" });
      setOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("marketing_listings").delete().eq("id", id);
      if (error) {
        console.error("Supabase Delete Error (marketing_listings):", error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["marketing_listings"] });
      toast({ title: "Listing deleted" });
    }
  });

  const resetForm = () => {
    setEditingId(null);
    setCarId("");
    setPlatforms([]);
    setAskingPrice("");
    setLeadsCount("0");
    setStatus("Active");
    setListingUrl("");
    setNotes("");
  };

  const handleEdit = (l: any) => {
    setEditingId(l.id);
    setCarId(l.car_id);
    setPlatforms(l.platform ? l.platform.split(", ") : []);
    setAskingPrice(l.asking_price?.toString() || "");
    setLeadsCount(l.leads_generated?.toString() || "0");
    setStatus(l.status || "Active");
    setListingUrl(l.listing_url || "");
    setNotes("");
    setOpen(true);
  };

  const handlePlatformToggle = (p: string) => {
    setPlatforms(prev => 
      prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
    );
  };

  const filtered = listings.filter((l: any) => {
    const carName = `${l.cars.year} ${l.cars.make} ${l.cars.model}`.toLowerCase();
    return carName.includes(searchTerm.toLowerCase());
  });

  const activeCount = listings.filter((l: any) => l.status === "Active").length;
  const soldCount = listings.filter((l: any) => l.status === "Sold").length;
  const totalLeads = listings.reduce((sum: number, l: any) => sum + (Number(l.leads_generated) || 0), 0);

  const getStatusBadge = (s: string) => {
    switch (s) {
      case "Active": return <Badge className="bg-green-500 hover:bg-green-600">Active</Badge>;
      case "Paused": return <Badge className="bg-yellow-500 hover:bg-yellow-600">Paused</Badge>;
      case "Sold": return <Badge className="bg-blue-500 hover:bg-blue-600">Sold</Badge>;
      case "Removed": return <Badge variant="secondary">Removed</Badge>;
      default: return <Badge>{s}</Badge>;
    }
  };

  return (
    <AppLayout title="Marketing & Listings">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-3xl tracking-tight font-bold">Marketing & Listings</h2>
            <p className="text-muted-foreground">Track where cars are listed and how many leads each gets.</p>
          </div>
          <Dialog open={open} onOpenChange={(val) => {
            if (!val) resetForm();
            setOpen(val);
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Add Listing</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit Listing" : "Add Listing"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Car *</label>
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
                  <label className="text-sm font-medium">Platforms</label>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    {PLATFORMS.map(p => (
                      <div key={p} className="flex items-center space-x-2">
                        <Checkbox 
                          id={`platform-${p}`} 
                          checked={platforms.includes(p)}
                          onCheckedChange={() => handlePlatformToggle(p)}
                        />
                        <label htmlFor={`platform-${p}`} className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                          {p}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Asking Price</label>
                    <Input type="number" value={askingPrice} onChange={(e) => setAskingPrice(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Leads Count</label>
                    <Input type="number" value={leadsCount} onChange={(e) => setLeadsCount(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Status</label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Paused">Paused</SelectItem>
                      <SelectItem value="Sold">Sold</SelectItem>
                      <SelectItem value="Removed">Removed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Listing URL (Optional)</label>
                  <Input value={listingUrl} onChange={(e) => setListingUrl(e.target.value)} placeholder="https://..." />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Notes</label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                </div>
                
                <Button className="w-full" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                  {mutation.isPending ? "Saving..." : "Save Listing"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Listings" value={listings.length} icon={<Megaphone className="w-5 h-5" />} />
          <StatCard label="Active Listings" value={activeCount} icon={<Megaphone className="w-5 h-5 text-green-500" />} />
          <StatCard label="Total Leads" value={totalLeads} icon={<Users className="w-5 h-5 text-primary" />} />
          <StatCard label="Sold from Listings" value={soldCount} icon={<DollarSign className="w-5 h-5 text-blue-500" />} />
        </div>

        <div className="relative mb-6 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by car..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Loading listings...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-lg border border-border">
            <Megaphone className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No listings found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((l: any) => (
              <Card key={l.id}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">
                      {l.cars.year} {l.cars.make} {l.cars.model}
                    </CardTitle>
                    <div className="mt-1 flex items-center gap-2">
                      {getStatusBadge(l.status)}
                      <span className="text-sm font-medium">
                        {formatCurrency(l.asking_price, currentBranch?.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1 flex-col sm:flex-row">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(l)}>
                      <Edit2 className="w-4 h-4 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => {
                      if (confirm("Delete this listing?")) deleteMutation.mutate(l.id);
                    }}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {l.platform ? l.platform.split(", ").map((p: string) => (
                      <Badge key={p} variant="secondary" className="text-xs font-normal">
                        {p}
                      </Badge>
                    )) : null}
                  </div>
                  
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Users className="w-4 h-4" /> 
                      <span className="font-medium text-foreground">{l.leads_generated || 0}</span> leads
                    </div>
                    {l.listing_url && (
                      <a href={l.listing_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline flex items-center gap-1">
                        View <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
