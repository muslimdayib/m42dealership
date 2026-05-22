import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { PublicLayout } from "@/components/PublicLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Car as CarIcon, Calendar, Phone, MapPin, CheckCircle2, Loader2 } from "lucide-react";
import { formatCurrency } from "@/lib/format";
import { toast } from "sonner";
import { z } from "zod";

const apptSchema = z.object({
  customer_name: z.string().trim().min(1, "Name required").max(100),
  customer_phone: z.string().trim().min(5, "Phone required").max(40),
  customer_email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  preferred_date: z.string().optional(),
  message: z.string().trim().max(1000).optional(),
});

export default function PublicCarDetail() {
  const { id } = useParams<{ id: string }>();
  const [car, setCar] = useState<any>(null);
  const [images, setImages] = useState<{ image_url: string }[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [form, setForm] = useState({ customer_name: "", customer_phone: "", customer_email: "", preferred_date: "", message: "" });

  useEffect(() => { if (id) load(); }, [id]);

  async function load() {
    setLoading(true);
    const [{ data: c }, { data: imgs }] = await Promise.all([
      supabase
        .from("cars")
        .select("id, make, model, year, color, mileage, transmission, engine_type, selling_price, condition, title_type, branch_id, branches(name, currency, country)")
        .eq("id", id!)
        .eq("status", "available")
        .maybeSingle(),
      supabase.from("car_images").select("image_url, is_primary").eq("car_id", id!).order("is_primary", { ascending: false }),
    ]);
    setCar(c);
    setImages(imgs ?? []);
    setLoading(false);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = apptSchema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.errors[0].message);
      return;
    }
    setSubmitting(true);
    const { error } = await supabase.from("appointments").insert({
      car_id: car.id,
      branch_id: car.branch_id,
      customer_name: parsed.data.customer_name,
      customer_phone: parsed.data.customer_phone,
      customer_email: parsed.data.customer_email || null,
      preferred_date: parsed.data.preferred_date || null,
      message: parsed.data.message || null,
    });
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDone(true);
    toast.success("Appointment requested");
  }

  if (loading) return <PublicLayout><div className="max-w-5xl mx-auto px-4 py-10 text-muted-foreground">Loading…</div></PublicLayout>;
  if (!car) return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <CarIcon className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
        <h1 className="tracking-tight text-2xl font-bold mb-2">Vehicle not available</h1>
        <p className="text-muted-foreground mb-4">This vehicle may have been sold or removed.</p>
        <Link to="/showroom"><Button variant="premium">Back to inventory</Button></Link>
      </div>
    </PublicLayout>
  );

  const currency = car.branches?.currency ?? "USD";
  const main = images[activeImg]?.image_url;

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <Link to="/showroom" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to inventory
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Gallery */}
          <div className="space-y-3">
            <Card className="overflow-hidden bg-secondary aspect-[4/3]">
              {main ? <img src={main} alt={`${car.year} ${car.make} ${car.model}`} className="w-full h-full object-cover" /> : (
                <div className="w-full h-full flex items-center justify-center"><CarIcon className="w-16 h-16 text-muted-foreground/40" /></div>
              )}
            </Card>
            {images.length > 1 && (
              <div className="grid grid-cols-5 gap-2">
                {images.slice(0, 10).map((img, i) => (
                  <button key={i} onClick={() => setActiveImg(i)} className={`aspect-square rounded-md overflow-hidden border-2 ${activeImg === i ? "border-primary" : "border-transparent"}`}>
                    <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details */}
          <div className="space-y-5">
            <div>
              {car.branches?.name && <Badge variant="secondary" className="mb-3"><MapPin className="w-3 h-3 mr-1" />{car.branches.name}</Badge>}
              <h1 className="tracking-tight text-3xl sm:text-4xl font-bold">{car.year} {car.make} {car.model}</h1>
              <p className="text-muted-foreground mt-1">{car.color ?? "—"} · {car.transmission ?? "—"} · {car.engine_type ?? "—"}</p>
            </div>

            <div className="border-y border-border py-4">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Asking price</p>
              <p className="text-4xl font-bold tracking-tight text-primary">
                {car.selling_price ? formatCurrency(car.selling_price, currency) : "Contact us"}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-muted-foreground">Mileage</dt><dd className="font-medium">{car.mileage?.toLocaleString() ?? "—"} mi</dd></div>
              <div><dt className="text-muted-foreground">Condition</dt><dd className="font-medium capitalize">{car.condition}</dd></div>
              <div><dt className="text-muted-foreground">Title</dt><dd className="font-medium capitalize">{car.title_type}</dd></div>
              <div><dt className="text-muted-foreground">Transmission</dt><dd className="font-medium">{car.transmission ?? "—"}</dd></div>
            </dl>

            <Card className="p-5 bg-gradient-surface">
              {done ? (
                <div className="text-center py-6">
                  <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-2" />
                  <h3 className="tracking-tight text-xl font-semibold mb-1">Request received</h3>
                  <p className="text-sm text-muted-foreground">Our team will contact you shortly to confirm.</p>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Calendar className="w-5 h-5 text-primary" />
                    <h3 className="tracking-tight text-xl font-semibold">Book an appointment</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Full name *</Label>
                      <Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required maxLength={100} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Phone *</Label>
                      <Input type="tel" value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} required maxLength={40} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Email</Label>
                      <Input type="email" value={form.customer_email} onChange={(e) => setForm({ ...form, customer_email: e.target.value })} maxLength={255} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Preferred date</Label>
                      <Input type="date" value={form.preferred_date} onChange={(e) => setForm({ ...form, preferred_date: e.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Message</Label>
                    <Textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={1000} placeholder="Anything you'd like us to know?" />
                  </div>
                  <Button type="submit" variant="premium" className="w-full" disabled={submitting}>
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Request appointment"}
                  </Button>
                </form>
              )}
            </Card>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
