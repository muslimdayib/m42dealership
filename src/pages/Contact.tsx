import { useState } from "react";
import { PublicLayout } from "@/components/PublicLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, Loader2, Mail, Phone } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1, "Name required").max(100),
  phone: z.string().trim().min(5, "Phone required").max(40),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  message: z.string().trim().min(1, "Message required").max(1000),
});

export default function Contact() {
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.errors[0].message);
    setSubmitting(true);
    // Reuse the appointments table for general inquiries (no car_id, no branch_id).
    const { error } = await supabase.from("appointments").insert({
      customer_name: parsed.data.name,
      customer_phone: parsed.data.phone,
      customer_email: parsed.data.email || null,
      message: parsed.data.message,
    });
    setSubmitting(false);
    if (error) return toast.error(error.message);
    setDone(true);
    toast.success("Message sent");
  }

  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center mb-10">
          <h1 className="tracking-tight text-4xl font-bold mb-2">Get in touch</h1>
          <p className="text-muted-foreground">We'll respond within one business day.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <Card className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Phone className="w-5 h-5 text-primary" /></div>
            <div><p className="text-xs text-muted-foreground">Call us</p><p className="font-medium">Available on request</p></div>
          </Card>
          <Card className="p-5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Mail className="w-5 h-5 text-primary" /></div>
            <div><p className="text-xs text-muted-foreground">Email</p><p className="font-medium">Use the form below</p></div>
          </Card>
        </div>

        <Card className="p-6 bg-gradient-surface">
          {done ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-3" />
              <h3 className="tracking-tight text-2xl font-semibold mb-1">Thanks — message received</h3>
              <p className="text-muted-foreground">We'll get back to you soon.</p>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Full name *</Label>
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={100} />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone *</Label>
                  <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required maxLength={40} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={255} />
              </div>
              <div className="space-y-1.5">
                <Label>Message *</Label>
                <Textarea rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required maxLength={1000} />
              </div>
              <Button type="submit" variant="premium" className="w-full" disabled={submitting}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send message"}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </PublicLayout>
  );
}
