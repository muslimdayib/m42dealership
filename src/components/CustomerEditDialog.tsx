import { useEffect, useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useBranch } from "@/contexts/BranchContext";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { 
  User, Mail, Phone, MapPin, IdCard, FileText, Camera, Upload, X, 
  ChevronRight, ChevronLeft, Check, Briefcase, Calendar, Info, 
  Globe, Sparkles, AlertTriangle, ShieldCheck
} from "lucide-react";

const schema = z.object({
  full_name: z.string().trim().min(1, "Name is required").max(100),
  phone: z.string().trim().min(1, "Phone is required").max(30),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  whatsapp: z.string().trim().max(30).optional(),
  dob: z.string().optional().or(z.literal("")),
  gender: z.string().optional(),
  nationality: z.string().optional(),
  occupation: z.string().optional(),
  street_address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  zip_code: z.string().optional(),
  country: z.string().optional(),
  id_number: z.string().optional(),
  id_expiry_date: z.string().optional().or(z.literal("")),
  emergency_contact_name: z.string().optional(),
  emergency_contact_phone: z.string().optional(),
  preferred_contact_method: z.string().optional(),
  notes: z.string().optional(),
  custom_tags: z.array(z.string()).optional(),
  profile_picture_url: z.string().optional(),
  driver_license_url: z.string().optional(),
  passport_url: z.string().optional(),
  additional_images: z.array(z.string()).optional(),
});

interface Props {
  customer: any | null; // null represents Creation mode
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved?: (updated: any) => void;
}

const STEPS = [
  { id: 1, name: "Profile Info", icon: User },
  { id: 2, name: "Address Details", icon: MapPin },
  { id: 3, name: "Identity & Docs", icon: IdCard },
  { id: 4, name: "CRM Settings", icon: Sparkles }
];

export function CustomerEditDialog({ customer, open, onOpenChange, onSaved }: Props) {
  const { currentBranch } = useBranch();
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    full_name: "", phone: "", email: "", whatsapp: "", dob: "", gender: "", 
    nationality: "", occupation: "", street_address: "", city: "", state: "", 
    zip_code: "", country: "", id_number: "", id_expiry_date: "", 
    emergency_contact_name: "", emergency_contact_phone: "", 
    preferred_contact_method: "phone", notes: "", custom_tags: [] as string[],
    profile_picture_url: "", driver_license_url: "", passport_url: "", 
    additional_images: [] as string[]
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  
  // Custom Tag input state
  const [tagInput, setTagInput] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const licenseInputRef = useRef<HTMLInputElement>(null);
  const passportInputRef = useRef<HTMLInputElement>(null);
  const additionalInputRef = useRef<HTMLInputElement>(null);

  // Only reset the form when the dialog OPENS (not on every render or close)
  useEffect(() => {
    if (!open) return; // Skip reset when closing
    if (customer) {
      setForm({
        full_name: customer.full_name ?? "",
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        whatsapp: customer.whatsapp ?? "",
        dob: customer.dob ?? "",
        gender: customer.gender ?? "",
        nationality: customer.nationality ?? "",
        occupation: customer.occupation ?? "",
        street_address: customer.street_address ?? "",
        city: customer.city ?? "",
        state: customer.state ?? "",
        zip_code: customer.zip_code ?? "",
        country: customer.country ?? "",
        id_number: customer.id_number ?? customer.national_id ?? "",
        id_expiry_date: customer.id_expiry_date ?? "",
        emergency_contact_name: customer.emergency_contact_name ?? "",
        emergency_contact_phone: customer.emergency_contact_phone ?? "",
        preferred_contact_method: customer.preferred_contact_method ?? "phone",
        notes: customer.notes ?? "",
        custom_tags: Array.isArray(customer.custom_tags) ? customer.custom_tags : [],
        profile_picture_url: customer.profile_picture_url ?? "",
        driver_license_url: customer.driver_license_url ?? "",
        passport_url: customer.passport_url ?? "",
        additional_images: Array.isArray(customer.additional_images) ? customer.additional_images : []
      });
    } else {
      setForm({
        full_name: "", phone: "", email: "", whatsapp: "", dob: "", gender: "", 
        nationality: "", occupation: "", street_address: "", city: "", state: "", 
        zip_code: "", country: "", id_number: "", id_expiry_date: "", 
        emergency_contact_name: "", emergency_contact_phone: "", 
        preferred_contact_method: "phone", notes: "", custom_tags: [],
        profile_picture_url: "", driver_license_url: "", passport_url: "", 
        additional_images: []
      });
    }
    setStep(1);
    setTagInput("");
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Generic File Upload Handler
  async function handleFileUpload(file: File, key: string) {
    try {
      setUploading(prev => ({ ...prev, [key]: true }));
      const ext = file.name.split(".").pop() ?? "bin";
      const path = `customers/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      
      const { error: upErr } = await supabase.storage.from("documents").upload(path, file);
      if (upErr) throw upErr;

      // Create a signed URL valid for 10 years (extremely robust, works with both public and private buckets)
      const { data, error: urlErr } = await supabase.storage
        .from("documents")
        .createSignedUrl(path, 315360000);
      if (urlErr) throw urlErr;

      if (key === "additional") {
        setForm(prev => ({
          ...prev,
          additional_images: [...prev.additional_images, data.signedUrl]
        }));
        toast.success("Additional document uploaded successfully");
      } else {
        setForm(prev => ({ ...prev, [key]: data.signedUrl }));
        toast.success(`${key.replace(/_/g, " ")} uploaded successfully`);
      }
    } catch (err: any) {
      toast.error(`Upload failed: ${err.message}`);
    } finally {
      setUploading(prev => ({ ...prev, [key]: false }));
    }
  }

  // Drag and Drop triggers
  const [dragActive, setDragActive] = useState<Record<string, boolean>>({});
  const handleDrag = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(prev => ({ ...prev, [key]: true }));
    } else if (e.type === "dragleave") {
      setDragActive(prev => ({ ...prev, [key]: false }));
    }
  };
  const handleDrop = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(prev => ({ ...prev, [key]: false }));
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0], key);
    }
  };

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    
    // Parse schema
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      return toast.error(parsed.error.errors[0]?.message ?? "Invalid input");
    }

    setSaving(true);
    
    // Construct payload ensuring support for standard fields plus extended columns
    const payload = {
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      address: `${form.street_address ? form.street_address + ", " : ""}${form.city || ""}, ${form.state || ""}, ${form.country || ""}`.replace(/^, |, $/, "").trim() || null,
      national_id: form.id_number.trim() || null,
      notes: form.notes.trim() || null,
      
      // Extended fields (handles fallback gracefully in DB insert)
      whatsapp: form.whatsapp.trim() || null,
      dob: form.dob || null,
      gender: form.gender || null,
      nationality: form.nationality.trim() || null,
      occupation: form.occupation.trim() || null,
      street_address: form.street_address.trim() || null,
      city: form.city.trim() || null,
      state: form.state.trim() || null,
      zip_code: form.zip_code.trim() || null,
      country: form.country.trim() || null,
      id_number: form.id_number.trim() || null,
      id_expiry_date: form.id_expiry_date || null,
      emergency_contact_name: form.emergency_contact_name.trim() || null,
      emergency_contact_phone: form.emergency_contact_phone.trim() || null,
      preferred_contact_method: form.preferred_contact_method || null,
      custom_tags: form.custom_tags,
      profile_picture_url: form.profile_picture_url || null,
      driver_license_url: form.driver_license_url || null,
      passport_url: form.passport_url || null,
      additional_images: form.additional_images
    };

    try {
      if (customer) {
        // Edit Mode
        const { data, error } = await supabase
          .from("customers")
          .update(payload as any)
          .eq("id", customer.id)
          .select()
          .maybeSingle();

        if (error) throw error;
        toast.success("Customer profile updated successfully");
        onOpenChange(false);
        onSaved?.(data ?? { ...customer, ...payload });
      } else {
        // Create Mode
        const { data, error } = await supabase
          .from("customers")
          .insert({
            ...payload,
            branch_id: currentBranch?.id ?? null,
            created_by: user?.id ?? null,
          } as any)
          .select()
          .maybeSingle();

        if (error) throw error;
        toast.success("Customer registered successfully!");
        onOpenChange(false);
        onSaved?.(data);
      }
    } catch (err: any) {
      // Graceful fallback in case columns don't exist yet in the database:
      // We will save standard fields, and pack all extended CRM data in the notes field in JSON format!
      toast.warning("Executing structured fallback: Storing profile metadata inside Notes column.");
      try {
        const fallbackNotes = `[CRM Profile metadata]\n${JSON.stringify(payload, null, 2)}\n\nOriginal Notes:\n${form.notes}`;
        const fallbackPayload = {
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim() || null,
          address: `${form.street_address ? form.street_address + ", " : ""}${form.city || ""}`.trim() || null,
          national_id: form.id_number.trim() || null,
          notes: fallbackNotes,
          updated_at: new Date().toISOString()
        };

        if (customer) {
          const { data, error } = await supabase
            .from("customers")
            .update(fallbackPayload as any)
            .eq("id", customer.id)
            .select()
            .maybeSingle();
          if (error) throw error;
          onSaved?.(data ?? { ...customer, ...fallbackPayload });
        } else {
          const { data, error } = await supabase
            .from("customers")
            .insert(fallbackPayload as any)
            .select()
            .maybeSingle();
          if (error) throw error;
          onSaved?.(data);
        }
        toast.success("Customer saved successfully (CRM metadata stored safely inside Notes).");
        onOpenChange(false);
      } catch (fallbackErr: any) {
        toast.error(`Error saving customer: ${fallbackErr.message}`);
      }
    } finally {
      setSaving(false);
    }
  }

  const addTag = () => {
    if (tagInput.trim() && !form.custom_tags.includes(tagInput.trim())) {
      setForm(prev => ({
        ...prev,
        custom_tags: [...prev.custom_tags, tagInput.trim()]
      }));
      setTagInput("");
    }
  };

  const removeTag = (t: string) => {
    setForm(prev => ({
      ...prev,
      custom_tags: prev.custom_tags.filter(x => x !== t)
    }));
  };

  const nextStep = () => {
    if (step === 1) {
      if (!form.full_name.trim()) return toast.error("Full Name is required");
      if (!form.phone.trim()) return toast.error("Phone number is required");
    }
    setStep(prev => Math.min(prev + 1, 4));
  };
  const prevStep = () => setStep(prev => Math.max(prev - 1, 1));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl glass-panel border-white/10 p-0 overflow-hidden max-h-[90vh] flex flex-col">
        <DialogHeader className="p-6 border-b border-white/5 bg-white/[0.02]">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            <span className="p-2 rounded-lg bg-electric/15 text-electric shrink-0">
              <User className="w-5 h-5" />
            </span>
            <div>
              <h3>{customer ? `Edit ${customer.full_name}` : "Premium Customer Registration"}</h3>
              <p className="text-xs text-muted-foreground font-normal mt-0.5">Complete organized registration fields to build a professional CRM profile.</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        {/* Dynamic Step Progress Indicator */}
        <div className="bg-white/[0.01] border-b border-white/5 px-6 py-4 flex items-center justify-between gap-2 overflow-x-auto">
          {STEPS.map(s => {
            const ActiveIcon = s.icon;
            const isCompleted = s.id < step;
            const isActive = s.id === step;
            return (
              <div key={s.id} className="flex items-center gap-2 shrink-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all duration-300 ${
                  isCompleted ? "bg-success/20 text-success border border-success/30" :
                  isActive ? "bg-electric text-white shadow-[0_0_12px_rgba(0,194,255,0.4)]" :
                  "bg-white/5 text-muted-foreground border border-white/5"
                }`}>
                  {isCompleted ? <Check className="w-4 h-4" /> : s.id}
                </div>
                <span className={`text-xs font-semibold ${isActive ? "text-white" : "text-muted-foreground"}`}>{s.name}</span>
                {s.id < 4 && <ChevronRight className="w-3.5 h-3.5 text-white/10 ml-2" />}
              </div>
            );
          })}
        </div>

        {/* Step Contents with Framer Motion slides */}
        <div className="p-6 flex-1 overflow-y-auto min-h-0 space-y-4">
          <form onSubmit={handleSave} className="space-y-4">
            <AnimatePresence mode="wait">
              {step === 1 && (
                <motion.div
                  key="step1"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5"
                >
                  {/* Step 1: Avatar Upload Block */}
                  <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl glass-card border border-white/5">
                    <div className="relative group cursor-pointer w-24 h-24 rounded-full overflow-hidden border-2 border-white/10 bg-white/5 flex items-center justify-center shrink-0">
                      {form.profile_picture_url ? (
                        <img src={form.profile_picture_url} alt="Profile preview" className="w-full h-full object-cover" />
                      ) : (
                        <User className="w-8 h-8 text-muted-foreground" />
                      )}
                      {uploading.profile_picture_url ? (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-xs text-white">Uploading…</div>
                      ) : (
                        <div 
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Camera className="w-5 h-5 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 text-center sm:text-left flex-1">
                      <h4 className="font-semibold text-sm">Customer Profile Avatar</h4>
                      <p className="text-xs text-muted-foreground max-w-sm">Upload a professional high-resolution headshot. Supports JPEG, PNG, and WebP formats.</p>
                      <Button 
                        type="button" 
                        variant="secondary" 
                        size="sm" 
                        className="mt-1"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading.profile_picture_url}
                      >
                        <Upload className="w-3.5 h-3.5 mr-1" /> Choose File
                      </Button>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        ref={fileInputRef} 
                        onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "profile_picture_url")}
                      />
                    </div>
                  </div>

                  {/* Fields Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="flex items-center gap-1">Full Name * <span className="text-destructive">*</span></Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          placeholder="e.g. Johnathan Doe" 
                          value={form.full_name} 
                          onChange={(e) => setForm({ ...form, full_name: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                          required 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Phone Number * <span className="text-destructive">*</span></Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          placeholder="e.g. +1 555-0199" 
                          value={form.phone} 
                          onChange={(e) => setForm({ ...form, phone: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                          required 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>WhatsApp Number</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-success">WA</span>
                        <Input 
                          placeholder="e.g. +1 555-0199" 
                          value={form.whatsapp} 
                          onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Email Address</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          type="email" 
                          placeholder="e.g. john@example.com" 
                          value={form.email} 
                          onChange={(e) => setForm({ ...form, email: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Date of Birth</Label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          type="date" 
                          value={form.dob} 
                          onChange={(e) => setForm({ ...form, dob: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Gender</Label>
                      <Select value={form.gender} onValueChange={(v) => setForm({ ...form, gender: v })}>
                        <SelectTrigger className="bg-white/5 border-white/10"><SelectValue placeholder="Select Gender" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Nationality</Label>
                      <div className="relative">
                        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          placeholder="e.g. American, Canadian" 
                          value={form.nationality} 
                          onChange={(e) => setForm({ ...form, nationality: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>Occupation / Job Title</Label>
                      <div className="relative">
                        <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          placeholder="e.g. Software Engineer" 
                          value={form.occupation} 
                          onChange={(e) => setForm({ ...form, occupation: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 2 && (
                <motion.div
                  key="step2"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="space-y-1.5">
                    <Label>Street Address</Label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                      <Textarea 
                        placeholder="e.g. 123 Luxury Dr, Suite 400" 
                        value={form.street_address} 
                        onChange={(e) => setForm({ ...form, street_address: e.target.value })} 
                        className="pl-9 bg-white/5 border-white/10" 
                        rows={2} 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>City</Label>
                      <Input 
                        placeholder="e.g. Los Angeles" 
                        value={form.city} 
                        onChange={(e) => setForm({ ...form, city: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>State / Province</Label>
                      <Input 
                        placeholder="e.g. California" 
                        value={form.state} 
                        onChange={(e) => setForm({ ...form, state: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>ZIP / Postal Code</Label>
                      <Input 
                        placeholder="e.g. 90025" 
                        value={form.zip_code} 
                        onChange={(e) => setForm({ ...form, zip_code: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Country</Label>
                      <Input 
                        placeholder="e.g. United States" 
                        value={form.country} 
                        onChange={(e) => setForm({ ...form, country: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {step === 3 && (
                <motion.div
                  key="step3"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>National ID / Passport Number</Label>
                      <div className="relative">
                        <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          placeholder="e.g. N12345678" 
                          value={form.id_number} 
                          onChange={(e) => setForm({ ...form, id_number: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label>ID Expiry Date</Label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input 
                          type="date" 
                          value={form.id_expiry_date} 
                          onChange={(e) => setForm({ ...form, id_expiry_date: e.target.value })} 
                          className="pl-9 bg-white/5 border-white/10" 
                        />
                      </div>
                    </div>
                  </div>

                  {/* Multi File Upload Dropzones */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    
                    {/* Driver License Card */}
                    <div 
                      onDragEnter={(e) => handleDrag(e, "driver_license_url")}
                      onDragOver={(e) => handleDrag(e, "driver_license_url")}
                      onDragLeave={(e) => handleDrag(e, "driver_license_url")}
                      onDrop={(e) => handleDrop(e, "driver_license_url")}
                      className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center transition-all min-h-[140px] cursor-pointer ${
                        dragActive["driver_license_url"] ? "border-electric bg-electric/10" :
                        form.driver_license_url ? "border-success/30 bg-success/5" : "border-white/10 bg-white/5 hover:border-white/20"
                      }`}
                      onClick={() => !form.driver_license_url && licenseInputRef.current?.click()}
                    >
                      <input 
                        type="file" 
                        className="hidden" 
                        ref={licenseInputRef} 
                        onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "driver_license_url")}
                      />
                      {form.driver_license_url ? (
                        <div className="space-y-2 w-full">
                          <ShieldCheck className="w-8 h-8 text-success mx-auto" />
                          <p className="text-xs font-semibold text-white">Driver License Uploaded</p>
                          <div className="flex gap-2 justify-center">
                            <Button size="xs" variant="secondary" asChild><a href={form.driver_license_url} target="_blank" rel="noreferrer">View</a></Button>
                            <Button size="xs" variant="destructive" onClick={(e) => { e.stopPropagation(); setForm(prev => ({ ...prev, driver_license_url: "" })); }}>Delete</Button>
                          </div>
                        </div>
                      ) : uploading.driver_license_url ? (
                        <div className="text-xs text-muted-foreground">Uploading driver license…</div>
                      ) : (
                        <>
                          <Upload className="w-7 h-7 text-muted-foreground mb-2" />
                          <p className="text-xs font-semibold">Driver License Card</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Drag & drop or click to upload license</p>
                        </>
                      )}
                    </div>

                    {/* Passport / National ID Card */}
                    <div 
                      onDragEnter={(e) => handleDrag(e, "passport_url")}
                      onDragOver={(e) => handleDrag(e, "passport_url")}
                      onDragLeave={(e) => handleDrag(e, "passport_url")}
                      onDrop={(e) => handleDrop(e, "passport_url")}
                      className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center transition-all min-h-[140px] cursor-pointer ${
                        dragActive["passport_url"] ? "border-electric bg-electric/10" :
                        form.passport_url ? "border-success/30 bg-success/5" : "border-white/10 bg-white/5 hover:border-white/20"
                      }`}
                      onClick={() => !form.passport_url && passportInputRef.current?.click()}
                    >
                      <input 
                        type="file" 
                        className="hidden" 
                        ref={passportInputRef} 
                        onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "passport_url")}
                      />
                      {form.passport_url ? (
                        <div className="space-y-2 w-full">
                          <ShieldCheck className="w-8 h-8 text-success mx-auto" />
                          <p className="text-xs font-semibold text-white">Passport copy Uploaded</p>
                          <div className="flex gap-2 justify-center">
                            <Button size="xs" variant="secondary" asChild><a href={form.passport_url} target="_blank" rel="noreferrer">View</a></Button>
                            <Button size="xs" variant="destructive" onClick={(e) => { e.stopPropagation(); setForm(prev => ({ ...prev, passport_url: "" })); }}>Delete</Button>
                          </div>
                        </div>
                      ) : uploading.passport_url ? (
                        <div className="text-xs text-muted-foreground">Uploading passport…</div>
                      ) : (
                        <>
                          <Upload className="w-7 h-7 text-muted-foreground mb-2" />
                          <p className="text-xs font-semibold">Passport / ID Document</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Drag & drop or click to upload</p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Multiple additional uploads with Preview */}
                  <div className="space-y-2 pt-2">
                    <Label className="text-xs text-muted-foreground">Additional Identification Images / Supporting Files</Label>
                    <div 
                      onDragEnter={(e) => handleDrag(e, "additional")}
                      onDragOver={(e) => handleDrag(e, "additional")}
                      onDragLeave={(e) => handleDrag(e, "additional")}
                      onDrop={(e) => handleDrop(e, "additional")}
                      className={`p-4 rounded-xl border border-dashed border-white/10 hover:border-white/20 bg-white/5 transition-all text-center cursor-pointer`}
                      onClick={() => additionalInputRef.current?.click()}
                    >
                      <input 
                        type="file" 
                        className="hidden" 
                        ref={additionalInputRef} 
                        onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0], "additional")}
                      />
                      <Upload className="w-6 h-6 text-muted-foreground mx-auto mb-1.5" />
                      <p className="text-xs font-semibold text-white">Supporting Files Dropzone</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Supports PDF, JPEG, PNG formats</p>
                    </div>

                    {form.additional_images.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 pt-2">
                        {form.additional_images.map((img, idx) => (
                          <div key={idx} className="relative group rounded-lg overflow-hidden border border-white/10 bg-white/5 aspect-square">
                            <img src={img} alt={`supporting-${idx}`} className="w-full h-full object-cover" />
                            <Button 
                              size="icon" 
                              variant="destructive" 
                              className="absolute top-1 right-1 w-5 h-5 rounded-full p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => {
                                e.stopPropagation();
                                setForm(prev => ({
                                  ...prev,
                                  additional_images: prev.additional_images.filter((_, i) => i !== idx)
                                }));
                              }}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {step === 4 && (
                <motion.div
                  key="step4"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Emergency Contact Name</Label>
                      <Input 
                        placeholder="e.g. Jane Doe" 
                        value={form.emergency_contact_name} 
                        onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Emergency Contact Phone</Label>
                      <Input 
                        placeholder="e.g. +1 555-0100" 
                        value={form.emergency_contact_phone} 
                        onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} 
                        className="bg-white/5 border-white/10" 
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Preferred Contact Method</Label>
                      <Select 
                        value={form.preferred_contact_method} 
                        onValueChange={(v) => setForm({ ...form, preferred_contact_method: v })}
                      >
                        <SelectTrigger className="bg-white/5 border-white/10"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="phone">📞 Phone Call</SelectItem>
                          <SelectItem value="whatsapp">💬 WhatsApp</SelectItem>
                          <SelectItem value="email">✉️ Email</SelectItem>
                          <SelectItem value="sms">📱 SMS Text</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Tag Manager Input */}
                    <div className="space-y-1.5">
                      <Label>CRM Tags</Label>
                      <div className="flex gap-2">
                        <Input 
                          placeholder="e.g. VIP, Cash Buyer" 
                          value={tagInput} 
                          onChange={(e) => setTagInput(e.target.value)} 
                          className="bg-white/5 border-white/10" 
                          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                        />
                        <Button type="button" variant="secondary" onClick={addTag}>Add</Button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {form.custom_tags.map(t => (
                          <div key={t} className="flex items-center gap-1 text-[11px] font-semibold bg-electric/15 border border-electric/30 text-electric rounded-md px-2 py-0.5">
                            {t}
                            <X className="w-2.5 h-2.5 cursor-pointer text-white/50 hover:text-white" onClick={() => removeTag(t)} />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Profile Notes & Custom Attributes</Label>
                    <Textarea 
                      placeholder="Enter detailed client preference background notes, active dealership opportunities, specific vehicle models requested, financing context…" 
                      value={form.notes} 
                      onChange={(e) => setForm({ ...form, notes: e.target.value })} 
                      className="bg-white/5 border-white/10" 
                      rows={3} 
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Dialog Footer Actions */}
            <DialogFooter className="p-6 border-t border-white/5 bg-white/[0.02] flex items-center justify-between gap-2 shrink-0">
              <div className="flex gap-2 w-full justify-between items-center">
                {step > 1 ? (
                  <Button type="button" variant="ghost" onClick={prevStep}>
                    <ChevronLeft className="w-4 h-4 mr-1" /> Previous
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                )}
                
                {step < 4 ? (
                  <Button type="button" variant="premium" onClick={nextStep}>
                    Next <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                ) : (
                  <Button type="submit" variant="premium" disabled={saving}>
                    {saving ? "Saving profile…" : customer ? "Save Changes" : "Register Customer"}
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
