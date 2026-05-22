import { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Truck, Building2, Globe, FileText, Trash2, Edit2 } from "lucide-react";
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

export default function Suppliers() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [type, setType] = useState("auction");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [notes, setNotes] = useState("");

  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suppliers")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const mutation = useMutation({
    mutationFn: async () => {
      if (!name) throw new Error("Name is required");
      
      const payload = { 
        name, 
        type, 
        contact_person: contactName, 
        phone, 
        email, 
        location: [city, country].filter(Boolean).join(", ")
      };
      
      if (editingId) {
        const { error } = await supabase.from("suppliers").update(payload).eq("id", editingId);
        if (error) {
          console.error("Supabase Update Error (suppliers):", error);
          throw error;
        }
      } else {
        const { error } = await supabase.from("suppliers").insert(payload);
        if (error) {
          console.error("Supabase Insert Error (suppliers):", error);
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      toast({ title: editingId ? "Supplier updated" : "Supplier added" });
      setOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("suppliers").delete().eq("id", id);
      if (error) {
        console.error("Supabase Delete Error (suppliers):", error);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      toast({ title: "Supplier deleted" });
    }
  });

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setType("auction");
    setContactName("");
    setPhone("");
    setEmail("");
    setCountry("");
    setCity("");
    setNotes("");
  };

  const handleEdit = (s: any) => {
    setEditingId(s.id);
    setName(s.name || "");
    setType(s.type || "auction");
    setContactName(s.contact_person || "");
    setPhone(s.phone || "");
    setEmail(s.email || "");
    
    // Split location back if possible
    if (s.location) {
      const parts = s.location.split(", ");
      if (parts.length === 2) {
        setCity(parts[0]);
        setCountry(parts[1]);
      } else {
        setCity(s.location);
        setCountry("");
      }
    } else {
      setCity("");
      setCountry("");
    }
    setNotes("");
    setOpen(true);
  };

  const filtered = suppliers.filter((s: any) => {
    const q = searchTerm.toLowerCase();
    return (s.name || "").toLowerCase().includes(q) || 
           (s.contact_person || "").toLowerCase().includes(q) || 
           (s.location || "").toLowerCase().includes(q);
  });

  const auctionCount = suppliers.filter((s: any) => s.type === "auction").length;
  const dealerCount = suppliers.filter((s: any) => s.type === "dealer").length;
  const importerCount = suppliers.filter((s: any) => s.type === "importer").length;

  const getTypeBadge = (t: string) => {
    switch (t) {
      case "auction": return <Badge className="bg-blue-500 hover:bg-blue-600">Auction</Badge>;
      case "dealer": return <Badge className="bg-green-500 hover:bg-green-600">Dealer</Badge>;
      case "importer": return <Badge className="bg-purple-500 hover:bg-purple-600">Importer</Badge>;
      default: return <Badge variant="secondary" className="bg-gray-500 hover:bg-gray-600 text-white">Other</Badge>;
    }
  };

  return (
    <AppLayout title="Suppliers">
      <div className="space-y-6 max-w-7xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-3xl tracking-tight font-bold">Suppliers</h2>
            <p className="text-muted-foreground">Manage auction houses, dealers, and importers.</p>
          </div>
          <Dialog open={open} onOpenChange={(val) => {
            if (!val) resetForm();
            setOpen(val);
          }}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" /> Add Supplier</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editingId ? "Edit Supplier" : "Add Supplier"}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 col-span-2">
                    <label className="text-sm font-medium">Company Name *</label>
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Copart" />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <label className="text-sm font-medium">Type</label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auction">Auction House</SelectItem>
                        <SelectItem value="dealer">Dealer</SelectItem>
                        <SelectItem value="importer">Importer</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Contact Name</label>
                    <Input value={contactName} onChange={(e) => setContactName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Phone</label>
                    <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Email</label>
                    <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Country</label>
                    <Input value={country} onChange={(e) => setCountry(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">City</label>
                    <Input value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <label className="text-sm font-medium">Notes</label>
                    <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
                  </div>
                </div>
                <Button className="w-full" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
                  {mutation.isPending ? "Saving..." : "Save Supplier"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Total Suppliers" value={suppliers.length} icon={<Truck className="w-5 h-5" />} />
          <StatCard label="Auctions" value={auctionCount} icon={<Building2 className="w-5 h-5 text-blue-500" />} />
          <StatCard label="Dealers" value={dealerCount} icon={<Building2 className="w-5 h-5 text-green-500" />} />
          <StatCard label="Importers" value={importerCount} icon={<Globe className="w-5 h-5 text-purple-500" />} />
        </div>

        <div className="relative mb-6 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, contact or country..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Loading suppliers...</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 bg-card rounded-lg border border-border">
            <Truck className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No suppliers found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((s: any) => (
              <Card key={s.id}>
                <CardHeader className="pb-3 flex flex-row items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{s.name}</CardTitle>
                    <div className="mt-1">{getTypeBadge(s.type)}</div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(s)}>
                      <Edit2 className="w-4 h-4 text-muted-foreground" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => {
                      if (confirm("Delete this supplier?")) deleteMutation.mutate(s.id);
                    }}>
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {s.contact_person && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <FileText className="w-4 h-4" /> {s.contact_person}
                    </div>
                  )}
                  {s.phone && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <FileText className="w-4 h-4 opacity-0" /> {s.phone}
                    </div>
                  )}
                  {s.email && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <FileText className="w-4 h-4 opacity-0" /> {s.email}
                    </div>
                  )}
                  {s.location && (
                    <div className="flex items-center gap-2 text-muted-foreground mt-2 pt-2 border-t border-border">
                      <Globe className="w-4 h-4" /> {s.location}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
