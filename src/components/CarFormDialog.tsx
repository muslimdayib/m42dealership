import { useState, useRef, useEffect, useMemo } from "react";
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
import { Loader2, Upload, X, AlertTriangle } from "lucide-react";
import { type CarStatus, CAR_STATUS_OPTIONS } from "@/lib/vehicle-status";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
  /** When provided, the dialog runs in edit mode and updates this car. */
  car?: any;
}

const CAR_MAKES = [
  "Toyota", "Honda", "Nissan", "Mazda", "Mitsubishi", "Subaru", "Suzuki", "Lexus", "Infiniti",
  "Hyundai", "Kia", "Genesis",
  "BMW", "Mercedes-Benz", "Audi", "Volkswagen", "Porsche", "Mini", "Opel",
  "Ford", "Chevrolet", "GMC", "Dodge", "Jeep", "RAM", "Cadillac", "Chrysler", "Tesla", "Lincoln",
  "Volvo", "Jaguar", "Land Rover", "Range Rover", "Bentley", "Rolls-Royce", "Ferrari", "Lamborghini", "Maserati",
  "Peugeot", "Renault", "Citroën", "Fiat", "Alfa Romeo", "Skoda", "Seat",
  "Other",
];

const MODEL_MAP: Record<string, string[]> = {
  Toyota: ["Camry", "Corolla", "RAV4", "Highlander", "Tacoma", "Tundra", "4Runner", "Prius", "Land Cruiser", "Fortuner", "Other"],
  Honda: ["Civic", "Accord", "CR-V", "HR-V", "Pilot", "Ridgeline", "Other"],
  BMW: ["3 Series", "5 Series", "7 Series", "X3", "X5", "X6", "M3", "M5", "Other"],
  "Mercedes-Benz": ["C-Class", "E-Class", "S-Class", "GLE", "GLC", "Other"],
  Ford: ["F-150", "Mustang", "Explorer", "Escape", "Focus", "Ranger", "Other"],
  Nissan: ["Altima", "Sentra", "Maxima", "Rogue", "Pathfinder", "Patrol", "Other"],
};

const ENGINE_TYPES = ["Petrol", "Diesel", "Hybrid", "Electric", "Plug-in Hybrid"];
const TRANSMISSIONS = ["Automatic", "Manual", "CVT", "Semi-Automatic"];
const COLORS = ["White", "Black", "Silver", "Gray", "Red", "Blue", "Green", "Yellow", "Orange", "Brown", "Gold", "Beige", "Purple", "Other"];

const blankForm = () => ({
  make: "",
  model: "",
  year: new Date().getFullYear(),
  vin: "",
  color: "",
  mileage: "",
  engine_type: "",
  transmission: "",
  purchase_price: "",
  selling_price: "",
  minimum_price: "",
  condition: "used" as string,
  title_type: "clean" as string,
  source_type: "manual" as string,
  supplier_id: "",
  auction_source: "",
  shipping_details: "",
  arrival_date: "",
  status: "available" as CarStatus,
  notes: "",
});

export function CarFormDialog({ open, onOpenChange, onSaved, car }: Props) {
  const { currentBranch } = useBranch();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isEdit = !!car;

  const [form, setForm] = useState(blankForm());
  const [hasActiveSale, setHasActiveSale] = useState(false);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  // Load suppliers for source tracking
  useEffect(() => {
    if (open) {
      supabase.from("suppliers").select("id, name, type").order("name").then(({ data }) => {
        setSuppliers(data ?? []);
      });
    }
  }, [open]);

  // "Other" custom text state
  const [makeOther, setMakeOther] = useState(false);
  const [customMake, setCustomMake] = useState("");
  const [modelOther, setModelOther] = useState(false);
  const [customModel, setCustomModel] = useState("");
  const [colorOther, setColorOther] = useState(false);
  const [customColor, setCustomColor] = useState("");

  const years = useMemo(() => {
    const current = new Date().getFullYear() + 1;
    const out: number[] = [];
    for (let y = current; y >= 1990; y--) out.push(y);
    return out;
  }, []);

  // Determine which models to show based on current make
  const modelOptions = useMemo(() => {
    const make = makeOther ? "" : form.make;
    return MODEL_MAP[make] ?? null; // null = free text input
  }, [form.make, makeOther]);

  // Hydrate form when editing
  useEffect(() => {
    if (car && open) {
      const carMake = car.make ?? "";
      const carModel = car.model ?? "";
      const carColor = car.color ?? "";

      // Detect "Other" for make
      const knownMake = CAR_MAKES.includes(carMake) && carMake !== "Other";
      setMakeOther(!knownMake && carMake !== "");
      setCustomMake(!knownMake ? carMake : "");

      // Detect "Other" for model
      const models = MODEL_MAP[carMake];
      const knownModel = models ? models.includes(carModel) && carModel !== "Other" : false;
      setModelOther(models ? (!knownModel && carModel !== "") : false);
      setCustomModel(models && !knownModel ? carModel : "");

      // Detect "Other" for color
      const knownColor = COLORS.includes(carColor) && carColor !== "Other";
      setColorOther(!knownColor && carColor !== "");
      setCustomColor(!knownColor ? carColor : "");

      setForm({
        make: knownMake ? carMake : (carMake ? "Other" : ""),
        model: models ? (knownModel ? carModel : (carModel ? "Other" : "")) : carModel,
        year: car.year ?? new Date().getFullYear(),
        vin: car.vin ?? "",
        color: knownColor ? carColor : (carColor ? "Other" : ""),
        mileage: car.mileage?.toString() ?? "",
        engine_type: car.engine_type ?? "",
        transmission: car.transmission ?? "",
        purchase_price: car.purchase_price?.toString() ?? "",
        selling_price: car.selling_price?.toString() ?? "",
        minimum_price: car.minimum_price?.toString() ?? "",
        condition: car.condition ?? "used",
        title_type: car.title_type ?? "clean",
        source_type: car.source_type ?? "manual",
        supplier_id: car.supplier_id ?? "",
        auction_source: car.auction_source ?? "",
        shipping_details: car.shipping_details ?? "",
        arrival_date: car.arrival_date ?? "",
        status: car.status ?? "available",
        notes: car.notes ?? "",
      });
      setFiles([]);
      // Check if the car has an active sale
      if (car.status === "sold") {
        (async () => {
          const { data: activeSales } = await supabase
            .from("sales")
            .select("id")
            .eq("car_id", car.id)
            .eq("status", "active")
            .limit(1);
          setHasActiveSale((activeSales ?? []).length > 0);
        })();
      } else {
        setHasActiveSale(false);
      }
    } else if (!car && open) {
      setForm(blankForm());
      setFiles([]);
      setHasActiveSale(false);
      setMakeOther(false);
      setCustomMake("");
      setModelOther(false);
      setCustomModel("");
      setColorOther(false);
      setCustomColor("");
    }
  }, [car, open]);

  function setField<K extends keyof ReturnType<typeof blankForm>>(k: K, v: ReturnType<typeof blankForm>[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  // Resolve "Other" fields to their final values for submission
  function resolveMake() { return makeOther ? customMake.trim() : form.make; }
  function resolveModel() {
    if (modelOther) return customModel.trim();
    if (!modelOptions) return form.model.trim(); // free text
    return form.model;
  }
  function resolveColor() { return colorOther ? customColor.trim() : form.color; }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isEdit && !currentBranch) return toast.error("Select a branch first");

    const finalMake = resolveMake();
    const finalModel = resolveModel();
    const finalColor = resolveColor();

    if (!finalMake || !finalModel || !form.year) return toast.error("Make, model, and year are required");

    setSaving(true);
    const payload: any = {
      make: finalMake,
      model: finalModel,
      year: Number(form.year),
      vin: form.vin.trim() || null,
      color: finalColor || null,
      mileage: form.mileage ? Number(form.mileage) : null,
      engine_type: form.engine_type.trim() || null,
      transmission: form.transmission.trim() || null,
      purchase_price: Number(form.purchase_price || 0),
      selling_price: form.selling_price ? Number(form.selling_price) : null,
      minimum_price: form.minimum_price ? Number(form.minimum_price) : null,
      condition: form.condition,
      title_type: form.title_type,
      source_type: form.source_type || "manual",
      supplier_id: form.supplier_id || null,
      auction_source: form.auction_source.trim() || null,
      shipping_details: form.shipping_details.trim() || null,
      arrival_date: form.arrival_date || null,
      status: form.status,
      notes: form.notes.trim() || null,
    };

    let carId: string | undefined;
    if (isEdit) {
      const { error } = await supabase.from("cars").update(payload).eq("id", car.id);
      if (error) {
        setSaving(false);
        return toast.error(error.message);
      }
      carId = car.id;
    } else {
      payload.branch_id = currentBranch!.id;
      payload.created_by = user?.id ?? null;
      const { data: created, error } = await supabase.from("cars").insert(payload).select().single();
      if (error) {
        setSaving(false);
        return toast.error(error.message);
      }
      carId = created.id;
    }

    // Upload any new images
    if (files.length > 0 && carId) {
      let hasPrimary = false;
      if (isEdit) {
        const { data: existing } = await supabase.from("car_images").select("is_primary").eq("car_id", carId);
        hasPrimary = (existing ?? []).some((i: any) => i.is_primary);
      }
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const ext = file.name.split(".").pop();
        const path = `${carId}/${Date.now()}-${i}.${ext}`;
        const { error: upErr } = await supabase.storage.from("car-images").upload(path, file);
        if (upErr) {
          toast.error(`Image upload failed: ${upErr.message}`);
          continue;
        }
        const { data: pub } = supabase.storage.from("car-images").getPublicUrl(path);
        await supabase.from("car_images").insert({
          car_id: carId,
          image_url: pub.publicUrl,
          storage_path: path,
          is_primary: !hasPrimary && i === 0,
        });
        if (!hasPrimary && i === 0) hasPrimary = true;
      }
    }

    setSaving(false);
    toast.success(isEdit ? "Vehicle updated" : "Car added to inventory");
    onSaved();
    onOpenChange(false);
    setFiles([]);
    if (!isEdit) setForm(blankForm());
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="tracking-tight text-2xl">{isEdit ? "Edit Vehicle" : "Add New Vehicle"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* CAR SOURCE */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Car Source</h3>
            <div className="grid grid-cols-3 gap-2">
              {(["auction", "dealer", "private"] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setField("source_type", src)}
                  className={`p-3 rounded-lg border-2 text-center text-sm font-medium transition-all ${
                    form.source_type === src
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:border-primary/50'
                  }`}
                >
                  {src === "auction" ? "🏷️ Auction" : src === "dealer" ? "🏢 Dealer" : "👤 Private"}
                </button>
              ))}
            </div>
            {(form.source_type === "dealer" || form.source_type === "private") && (
              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <Select value={form.supplier_id} onValueChange={(v) => setField("supplier_id", v)}>
                  <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {suppliers
                      .filter((s) => form.source_type === "dealer" ? s.type === "dealer" : true)
                      .map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </section>

          {/* BASIC INFO */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Basic Info</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* MAKE */}
              <div className="space-y-1.5">
                <Label>Make *</Label>
                <Select
                  value={makeOther ? "Other" : form.make}
                  onValueChange={(v) => {
                    if (v === "Other") {
                      setMakeOther(true);
                      setField("make", "Other");
                      // Reset model when make changes
                      setField("model", "");
                      setModelOther(false);
                      setCustomModel("");
                    } else {
                      setMakeOther(false);
                      setCustomMake("");
                      setField("make", v);
                      // Reset model when make changes
                      setField("model", "");
                      setModelOther(false);
                      setCustomModel("");
                    }
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select brand" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {CAR_MAKES.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
                {makeOther && (
                  <Input
                    value={customMake}
                    onChange={(e) => setCustomMake(e.target.value)}
                    placeholder="Enter custom make"
                    required
                  />
                )}
              </div>

              {/* MODEL — smart dropdown based on Make */}
              <div className="space-y-1.5">
                <Label>Model *</Label>
                {modelOptions ? (
                  <>
                    <Select
                      value={modelOther ? "Other" : form.model}
                      onValueChange={(v) => {
                        if (v === "Other") {
                          setModelOther(true);
                          setField("model", "Other");
                        } else {
                          setModelOther(false);
                          setCustomModel("");
                          setField("model", v);
                        }
                      }}
                    >
                      <SelectTrigger><SelectValue placeholder="Select model" /></SelectTrigger>
                      <SelectContent className="max-h-72">
                        {modelOptions.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {modelOther && (
                      <Input
                        value={customModel}
                        onChange={(e) => setCustomModel(e.target.value)}
                        placeholder="Enter custom model"
                        required
                      />
                    )}
                  </>
                ) : (
                  <Input
                    value={form.model}
                    onChange={(e) => setField("model", e.target.value)}
                    placeholder="e.g. Camry"
                    required
                  />
                )}
              </div>

              {/* YEAR */}
              <div className="space-y-1.5">
                <Label>Year *</Label>
                <Select value={String(form.year)} onValueChange={(v) => setField("year", Number(v))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {years.map((y) => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* COLOR */}
              <div className="space-y-1.5">
                <Label>Color</Label>
                <Select
                  value={colorOther ? "Other" : form.color}
                  onValueChange={(v) => {
                    if (v === "Other") {
                      setColorOther(true);
                      setField("color", "Other");
                    } else {
                      setColorOther(false);
                      setCustomColor("");
                      setField("color", v);
                    }
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Select color" /></SelectTrigger>
                  <SelectContent>
                    {COLORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
                {colorOther && (
                  <Input
                    value={customColor}
                    onChange={(e) => setCustomColor(e.target.value)}
                    placeholder="Enter custom color"
                  />
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Mileage</Label>
                <Input type="number" value={form.mileage} onChange={(e) => setField("mileage", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>VIN</Label>
                <Input value={form.vin} onChange={(e) => setField("vin", e.target.value)} />
              </div>
            </div>
          </section>

          {/* TECHNICAL */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Technical Info</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Transmission</Label>
                <Select value={form.transmission} onValueChange={(v) => setField("transmission", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {TRANSMISSIONS.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Engine Type</Label>
                <Select value={form.engine_type} onValueChange={(v) => setField("engine_type", v)}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {ENGINE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          {/* PRICING */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Pricing</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Purchase Price</Label>
                <Input type="number" step="0.01" value={form.purchase_price} onChange={(e) => setField("purchase_price", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Selling Price</Label>
                <Input type="number" step="0.01" value={form.selling_price} onChange={(e) => setField("selling_price", e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Minimum Price</Label>
                <Input type="number" step="0.01" value={form.minimum_price} onChange={(e) => setField("minimum_price", e.target.value)} />
              </div>
            </div>
          </section>

          {/* STATUS / CONDITION */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Status, Condition & Title</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Status</Label>
                {hasActiveSale ? (
                  <>
                    <Input disabled value="Sold" />
                    <div className="flex items-center gap-1.5 text-xs text-amber-600 mt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      This car has an active sale. To change status, cancel the sale in the Sales module first.
                    </div>
                  </>
                ) : (
                  <Select value={form.status} onValueChange={(v: any) => setField("status", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CAR_STATUS_OPTIONS.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Condition</Label>
                <Select value={form.condition} onValueChange={(v: any) => setField("condition", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">New</SelectItem>
                    <SelectItem value="used">Used</SelectItem>
                    <SelectItem value="damaged">Damaged</SelectItem>
                    <SelectItem value="salvage">Salvage</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Title Type</Label>
                <Select value={form.title_type} onValueChange={(v: any) => setField("title_type", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="clean">Clean</SelectItem>
                    <SelectItem value="salvage">Salvage</SelectItem>
                    <SelectItem value="rebuilt">Rebuilt</SelectItem>
                    <SelectItem value="parts_only">Parts Only</SelectItem>
                    <SelectItem value="flood">Flood</SelectItem>
                    <SelectItem value="lemon">Lemon Law Buyback</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          {/* OTHER */}
          <section className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Other</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Auction Source</Label>
                <Input value={form.auction_source} onChange={(e) => setField("auction_source", e.target.value)} placeholder="Copart, IAA…" />
              </div>
              <div className="space-y-1.5">
                <Label>Arrival Date</Label>
                <Input type="date" value={form.arrival_date} onChange={(e) => setField("arrival_date", e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Shipping / Import Details</Label>
              <Textarea value={form.shipping_details} onChange={(e) => setField("shipping_details", e.target.value)} rows={2} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea value={form.notes} onChange={(e) => setField("notes", e.target.value)} rows={2} />
            </div>
          </section>

          {/* PHOTOS */}
          <section className="space-y-2">
            <h3 className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">{isEdit ? "Add more photos" : "Photos"}</h3>
            <div className="flex flex-wrap gap-2">
              {files.map((f, i) => (
                <div key={i} className="relative w-20 h-20 rounded-md overflow-hidden border border-border">
                  <img src={URL.createObjectURL(f)} alt="" className="w-full h-full object-cover" />
                  <button type="button" onClick={() => setFiles(files.filter((_, idx) => idx !== i))} className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground rounded-full p-0.5">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => fileInputRef.current?.click()} className="w-20 h-20 rounded-md border-2 border-dashed border-border hover:border-primary hover:bg-secondary/50 transition flex items-center justify-center">
                <Upload className="w-5 h-5 text-muted-foreground" />
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(e) => setFiles([...files, ...Array.from(e.target.files ?? [])])} />
            </div>
            {!isEdit && <p className="text-xs text-muted-foreground">First image becomes the cover photo.</p>}
          </section>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" variant="premium" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {isEdit ? "Save Changes" : "Save Vehicle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
