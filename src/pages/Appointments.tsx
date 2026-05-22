import { useEffect, useState, useMemo, Component, ErrorInfo, ReactNode, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  Calendar, Phone, Mail, Trash2, Bell, CheckCircle2, 
  Clock, Search, User, Car as CarIcon, MessageSquare, 
  ExternalLink, CalendarDays, MapPin, CalendarClock
} from "lucide-react";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

interface Appt {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  message: string | null;
  preferred_date: string | null;
  status: string;
  created_at: string;
  cars: { id: string; year: number; make: string; model: string } | null;
  branches: { name: string } | null;
}

const statusColors: Record<string, string> = {
  pending: "bg-amber-50 border-amber-400",
  confirmed: "bg-blue-50 border-blue-400",
  completed: "bg-green-50 border-green-400",
  cancelled: "bg-red-50 border-red-300",
};

function timeAgo(dateStr?: string | null) {
  if (!dateStr) return "Unknown";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hours ago`;
  const days = Math.floor(hrs / 24);
  return `${days} days ago`;
}

function checkIsToday(dateStr: string | null) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  const t = new Date();
  return d.getDate() === t.getDate() && d.getMonth() === t.getMonth() && d.getFullYear() === t.getFullYear();
}

function getInitials(name?: string | null) {
  if (!name) return "?";
  return name.split(" ").map(n => n?.[0] || "").filter(Boolean).join("").substring(0, 2).toUpperCase();
}

class ErrorBoundary extends Component<{children: ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-destructive">
          <h1 className="text-xl font-bold mb-4">Something went wrong.</h1>
          <pre className="bg-destructive/10 p-4 rounded-md overflow-auto text-sm">
            {this.state.error?.toString()}
            {"\n\n"}
            {this.state.error?.stack}
          </pre>
        </div>
      );
    }
    return this.props.children; 
  }
}

export default function AppointmentsWrapper() {
  return (
    <AppLayout title="Appointments">
      <ErrorBoundary>
        <Appointments />
      </ErrorBoundary>
    </AppLayout>
  );
}

function Appointments() {
  const queryClient = useQueryClient();
  const [filterTab, setFilterTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [unreadCount, setUnreadCount] = useState(0);

  const { data: appts = [], isLoading } = useQuery({
    queryKey: ["appointments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("id, customer_name, customer_phone, customer_email, message, preferred_date, status, created_at, cars(id, year, make, model), branches(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Appt[]) ?? [];
    }
  });

  const isFormOpen = useRef(false);

  // Real-time notifications
  useEffect(() => {
    const channel = supabase.channel("appointments-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "appointments" }, (payload) => {
        const newAppt = payload.new as Appt;
        toast.success(`New appointment from ${newAppt.customer_name}!`);
        setUnreadCount(prev => prev + 1);
        try {
          const audio = new Audio("/notification.mp3");
          audio.play().catch(() => {});
        } catch (e) {}
        if (!isFormOpen.current) {
          queryClient.invalidateQueries({ queryKey: ["appointments"] });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string, status: string }) => {
      const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Status updated");
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (e: any) => toast.error(e.message)
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Appointment deleted");
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
    },
    onError: (e: any) => toast.error(e.message)
  });

  const handleStatusChange = (id: string, status: string) => {
    updateStatusMutation.mutate({ id, status });
  };

  const markAsRead = () => setUnreadCount(0);

  // Derived stats
  const totalCount = appts.length;
  const pendingCount = appts.filter(a => a.status === "pending").length;
  const confirmedCount = appts.filter(a => a.status === "confirmed").length;
  const completedCount = appts.filter(a => a.status === "completed").length;
  const cancelledCount = appts.filter(a => a.status === "cancelled").length;
  const todayCount = appts.filter(a => checkIsToday(a.preferred_date)).length;

  // Filter & Search & Sort
  const processedAppts = useMemo(() => {
    let result = [...appts];

    if (filterTab !== "all") {
      if (filterTab === "today") {
        result = result.filter(a => checkIsToday(a.preferred_date));
      } else {
        result = result.filter(a => a.status === filterTab);
      }
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(a => 
        (a.customer_name && a.customer_name.toLowerCase().includes(q)) || 
        (a.customer_phone && a.customer_phone.includes(q)) ||
        (a.customer_email && a.customer_email.toLowerCase().includes(q)) ||
        (a.cars && `${a.cars.year} ${a.cars.make} ${a.cars.model}`.toLowerCase().includes(q))
      );
    }

    result.sort((a, b) => {
      if (sortBy === "newest") return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortBy === "date_requested") {
        const dateA = a.preferred_date ? new Date(a.preferred_date).getTime() : 0;
        const dateB = b.preferred_date ? new Date(b.preferred_date).getTime() : 0;
        return dateB - dateA; // Future dates first
      }
      return 0;
    });

    return result;
  }, [appts, filterTab, search, sortBy]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto" onClick={unreadCount > 0 ? markAsRead : undefined}>
        
        {/* Header & Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-card">
            <CardContent className="p-4 flex flex-col justify-center">
              <p className="text-sm text-muted-foreground mb-1">Total Appointments</p>
              <p className="text-2xl font-bold">{totalCount}</p>
            </CardContent>
          </Card>
          <Card className="bg-amber-500/10 border-amber-500/20">
            <CardContent className="p-4 flex flex-col justify-center">
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm text-amber-600 font-medium">Pending</p>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
            </CardContent>
          </Card>
          <Card className="bg-blue-500/10 border-blue-500/20">
            <CardContent className="p-4 flex flex-col justify-center">
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm text-blue-600 font-medium">Confirmed</p>
                <CheckCircle2 className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-blue-700">{confirmedCount}</p>
            </CardContent>
          </Card>
          <Card className="bg-primary/10 border-primary/20 cursor-pointer hover:bg-primary/20 transition-colors" onClick={() => setFilterTab("today")}>
            <CardContent className="p-4 flex flex-col justify-center">
              <div className="flex items-center justify-between mb-1">
                <p className="text-sm text-primary font-medium">Today's Visits</p>
                <CalendarDays className="w-4 h-4 text-primary" />
              </div>
              <p className="text-2xl font-bold text-primary">{todayCount}</p>
            </CardContent>
          </Card>
        </div>

        {/* Controls */}
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 overflow-x-auto pb-1">
              {[
                { id: "all", label: "All", count: totalCount },
                { id: "pending", label: "Pending", count: pendingCount },
                { id: "confirmed", label: "Confirmed", count: confirmedCount },
                { id: "completed", label: "Completed", count: completedCount },
                { id: "cancelled", label: "Cancelled", count: cancelledCount },
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => setFilterTab(t.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                    filterTab === t.id 
                      ? "bg-primary text-primary-foreground tab-active shadow-sm" 
                      : "bg-transparent hover:bg-muted/50 text-muted-foreground"
                  }`}
                >
                  {t.label} 
                  <Badge variant="secondary" className={`ml-1 px-1.5 py-0 min-w-[20px] text-center ${filterTab === t.id ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted-foreground/10 text-muted-foreground"}`}>
                    {t.count}
                  </Badge>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Button variant="ghost" size="icon" onClick={markAsRead} className="relative">
                  <Bell className="w-5 h-5 text-muted-foreground" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-destructive rounded-full" />
                  )}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, phone, or car..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-card"
              />
            </div>
            <Select value={sortBy} onValueChange={setSortBy}>
              <SelectTrigger className="w-full sm:w-[180px] bg-card">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="oldest">Oldest First</SelectItem>
                <SelectItem value="date_requested">Date Requested</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* List */}
        
        {unreadCount > 0 && (
          <div className="bg-primary/10 border border-primary/20 p-4 rounded-xl flex items-center justify-between animate-slide-left shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                <Bell className="w-4 h-4 text-primary animate-pulse-gold" />
              </div>
              <p className="font-medium text-primary">You have {unreadCount} new appointment request(s).</p>
            </div>
            <Button size="sm" onClick={markAsRead} variant="outline" className="border-primary/20 text-primary hover:bg-primary/20">
              Dismiss
            </Button>
          </div>
        )}

        <div className="space-y-4 stagger-children">
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i} className="p-6 animate-pulse bg-card">
                <div className="flex gap-4">
                  <div className="w-12 h-12 bg-muted rounded-full"></div>
                  <div className="flex-1 space-y-3">
                    <div className="w-1/3 h-5 bg-muted rounded"></div>
                    <div className="w-1/4 h-4 bg-muted rounded"></div>
                  </div>
                </div>
              </Card>
            ))
          ) : processedAppts.length === 0 ? (
            <div className="py-20 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-4">
                <CalendarDays className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-medium mb-2">
                {filterTab === "pending" ? "No pending appointments — you're all caught up!" : "No appointments found"}
              </h3>
              <p className="text-muted-foreground">
                {search ? "Try adjusting your search filters." : "When new requests come in, they'll appear here."}
              </p>
            </div>
          ) : (
            processedAppts.map((a) => {
              const borderClass = statusColors[a.status] || "bg-card border-border";
              const isTodayReq = checkIsToday(a.preferred_date);
              
              return (
                <Card key={a.id} className={`overflow-hidden border-l-4 shadow-sm transition-all hover:shadow-md ${borderClass}`}>
                  <CardContent className="p-0">
                    <div className="flex flex-col md:flex-row">
                      {/* Left Side: Info */}
                      <div className="flex-1 p-5 md:p-6 flex flex-col sm:flex-row gap-5">
                        {/* Avatar */}
                        <div className="hidden sm:flex shrink-0 items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary font-bold text-lg">
                          {getInitials(a.customer_name)}
                        </div>
                        
                        <div className="flex-1 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="text-xl tracking-tight font-bold leading-tight flex items-center gap-2">
                                {a.customer_name || "Unknown Customer"}
                              </h3>
                              <div className="flex items-center gap-1 mt-1 text-sm text-muted-foreground">
                                <Clock className="w-3.5 h-3.5" /> 
                                Submitted {timeAgo(a.created_at)}
                              </div>
                            </div>
                            <Badge variant="outline" className={`capitalize shadow-sm flex items-center gap-1.5 px-2.5 py-1 ${
                              a.status === 'pending' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                              a.status === 'confirmed' ? 'bg-blue-50 text-blue-800 border-blue-200' :
                              a.status === 'completed' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : ''
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${
                                a.status === 'pending' ? 'bg-amber-500' :
                                a.status === 'confirmed' ? 'bg-blue-500' :
                                a.status === 'completed' ? 'bg-emerald-500' : 'bg-red-500'
                              }`} />
                              {a.status}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                            <div className="space-y-2">
                              <a href={`tel:${a.customer_phone || ''}`} className="flex items-center gap-2 text-foreground hover:text-primary transition-colors">
                                <Phone className="w-4 h-4 text-muted-foreground" /> 
                                <span className="font-medium">{a.customer_phone || 'No phone'}</span>
                              </a>
                              {a.customer_email && (
                                <a href={`mailto:${a.customer_email}`} className="flex items-center gap-2 text-foreground hover:text-primary transition-colors truncate">
                                  <Mail className="w-4 h-4 text-muted-foreground shrink-0" /> 
                                  <span className="truncate">{a.customer_email}</span>
                                </a>
                              )}
                            </div>
                            
                            <div className="space-y-2">
                              {a.cars && (
                                <div className="flex items-center gap-2 text-foreground">
                                  <CarIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                                  <span className="font-medium truncate">{a.cars.year} {a.cars.make} {a.cars.model}</span>
                                </div>
                              )}
                              {a.branches?.name && (
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <MapPin className="w-4 h-4 shrink-0" />
                                  <span className="truncate">{a.branches.name}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {a.preferred_date && (
                            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium ${
                              isTodayReq ? "bg-primary/10 text-primary border border-primary/20" : "bg-muted text-foreground"
                            }`}>
                              <CalendarClock className={`w-4 h-4 ${isTodayReq ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
                              Requested Date: {formatDate(a.preferred_date)}
                              {isTodayReq && <span className="ml-1 text-xs uppercase tracking-wider">(Today)</span>}
                            </div>
                          )}

                          {a.message && (
                            <div className="mt-4 bg-card border border-border/50 rounded-lg p-4 relative">
                              <MessageSquare className="absolute top-4 left-4 w-4 h-4 text-muted-foreground/40" />
                              <p className="text-sm pl-7 text-foreground/90 italic">"{a.message}"</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right Side: Actions */}
                      <div className="bg-white/80 backdrop-blur-sm p-5 md:w-64 border-t md:border-t-0 md:border-l border-border/50 flex flex-col gap-3 justify-center">
                        <Select value={a.status} onValueChange={(v) => handleStatusChange(a.id, v)}>
                          <SelectTrigger className="bg-background w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Mark Pending</SelectItem>
                            <SelectItem value="confirmed">Mark Confirmed</SelectItem>
                            <SelectItem value="completed">Mark Completed</SelectItem>
                            <SelectItem value="cancelled">Mark Cancelled</SelectItem>
                          </SelectContent>
                        </Select>

                        <div className="grid grid-cols-2 gap-2 mt-2">
                          {a.status === "pending" && (
                            <Button size="sm" className="w-full col-span-2 bg-blue-600 hover:bg-blue-700" onClick={() => handleStatusChange(a.id, "confirmed")}>
                              <CheckCircle2 className="w-4 h-4 mr-1.5" /> Confirm
                            </Button>
                          )}
                          {a.status === "confirmed" && (
                            <Button size="sm" className="w-full col-span-2 bg-green-600 hover:bg-green-700" onClick={() => handleStatusChange(a.id, "completed")}>
                              <CheckCircle2 className="w-4 h-4 mr-1.5" /> Complete
                            </Button>
                          )}
                          
                          <Button size="sm" variant="outline" className="w-full" asChild>
                            <a href={`tel:${a.customer_phone || ''}`}>
                              <Phone className="w-3.5 h-3.5 mr-1.5" /> Call
                            </a>
                          </Button>
                          <Button size="sm" variant="outline" className="w-full bg-[#25D366] text-white hover:bg-[#25D366]/90 border-transparent shadow-sm" asChild>
                            <a 
                              href={`https://wa.me/${(a.customer_phone || '').replace(/\D/g,'')}?text=${encodeURIComponent(`Hello ${a.customer_name || ''}, regarding your appointment request...`)}`}
                              target="_blank" 
                              rel="noopener noreferrer"
                            >
                              <MessageSquare className="w-3.5 h-3.5 mr-1.5" /> WhatsApp
                            </a>
                          </Button>
                          
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="w-full col-span-2 text-destructive hover:bg-destructive/10 mt-2" 
                            onClick={() => {
                              if (confirm("Are you sure you want to delete this appointment?")) {
                                deleteMutation.mutate(a.id);
                              }
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete Appointment
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>
  );
}
