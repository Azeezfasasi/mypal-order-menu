"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, Info, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { MobilityApi, toKobo } from "@/services/api/mobility-api";
import { uploadAccommodationFiles } from "@/services/api/upload-utils";
import {
  MOBILITY_CATEGORIES,
  VEHICLE_FEATURE_LABELS,
  type MobilityCategory,
  type MobilityVehicle,
  type VehicleFeature,
  type VehiclePayload,
} from "@/types/mobility-types";
import {
  CharterPricingSection,
  charterFromVehicle,
  emptyCharter,
  toCharterPayload,
  validateCharter,
  type CharterForm,
} from "./CharterPricingSection";

interface VehicleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle?: MobilityVehicle | null;
  defaultCategory: MobilityCategory;
}

/** Accessories are typed one per line (commas also split) and sent as a list */
const parseAccessories = (text: string) =>
  text
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
const MAX_ACCESSORIES = 20;
const MAX_ACCESSORY_LENGTH = 60;

const STEPS = ["Vehicle Details", "Photos", "Features", "Availability & Pricing", "Additional Details"];

const emptyForm = (category: MobilityCategory) => ({
  make: "",
  model: "",
  vehicle_class: "",
  company_name: "",
  plate_number: "",
  category,
  seat_count: "4",
  features: [] as VehicleFeature[],
  total_units: "1",
  available_units: "1",
  out_of_service_units: "0",
  base_price: "",
  discount_percentage: "",
  description: "",
  is_active: true,
  color: "",
  doors: "",
  drivetrain: "",
  engine: "",
  luggage_capacity: "",
  window_tint: "",
  child_seat_available: false,
  accessories: "",
  notes: "",
});

export function VehicleFormDialog({ open, onOpenChange, vehicle, defaultCategory }: VehicleFormDialogProps) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyForm(defaultCategory));
  const [images, setImages] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [charter, setCharter] = useState<CharterForm>(emptyCharter());
  const [charterReady, setCharterReady] = useState(true);
  const create = MobilityApi.useCreateVehicle();
  const update = MobilityApi.useUpdateVehicle();
  const isEdit = !!vehicle;

  const needsLookup = open && isEdit;
  const { data: vehicleList, isLoading: lookupLoading } = MobilityApi.useVehicles(
    { category: vehicle?.category ?? defaultCategory, limit: 100 },
    { enabled: needsLookup }
  );
  const listedVehicle = vehicleList?.items.find((v) => v.id === vehicle?.id);
  const savedVehicle = listedVehicle ?? vehicle;
  const savedCharter = savedVehicle?.charter;

  // The form is filled once per opening. Edits wait for the full vehicle from the list (fleet rows lack seats,
  // photos, features and more, and saving those blanks would wipe them); if the lookup fails it falls back to
  // the clicked row. A later refetch of the list never refills the form, so typing is never lost.
  const filled = useRef(false);
  const [formReady, setFormReady] = useState(false);

  // Charter pricing is locked until the saved pricing loads (edits replace the durations list), so it fills as
  // soon as that arrives and is never overwritten after that
  const charterFilled = useRef(false);
  useEffect(() => {
    if (!open || !isEdit) {
      charterFilled.current = false;
      return;
    }
    if (charterFilled.current) return;
    if (savedCharter) {
      setCharter(charterFromVehicle(savedCharter));
      setCharterReady(true);
      charterFilled.current = true;
    } else {
      setCharter(emptyCharter());
      setCharterReady(false);
    }
  }, [open, isEdit, savedCharter]);

  const previews = useMemo(() => newFiles.map((file) => URL.createObjectURL(file)), [newFiles]);
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  useEffect(() => {
    if (!open) {
      filled.current = false;
      setFormReady(false);
      return;
    }
    if (filled.current) return;
    if (isEdit && !listedVehicle && lookupLoading) return;
    filled.current = true;
    setStep(0);
    setNewFiles([]);
    if (savedVehicle) {
      setForm({
        make: savedVehicle.make,
        model: savedVehicle.model,
        vehicle_class: savedVehicle.vehicle_class,
        company_name: savedVehicle.company_name ?? "",
        plate_number: savedVehicle.plate_number,
        category: savedVehicle.category ?? defaultCategory,
        seat_count: String(savedVehicle.seat_count ?? ""),
        features: savedVehicle.features,
        total_units: String(savedVehicle.total_units),
        available_units: String(savedVehicle.available_units),
        out_of_service_units: String(savedVehicle.out_of_service_units),
        base_price: savedVehicle.base_price ? String(savedVehicle.base_price) : "",
        discount_percentage: savedVehicle.discount_percentage ? String(savedVehicle.discount_percentage) : "",
        description: savedVehicle.description ?? "",
        is_active: savedVehicle.is_active,
        color: savedVehicle.color ?? "",
        doors: savedVehicle.doors ? String(savedVehicle.doors) : "",
        drivetrain: savedVehicle.drivetrain ?? "",
        engine: savedVehicle.engine ?? "",
        luggage_capacity: savedVehicle.luggage_capacity ? String(savedVehicle.luggage_capacity) : "",
        window_tint: savedVehicle.window_tint ?? "",
        child_seat_available: savedVehicle.child_seat_available,
        accessories: (savedVehicle.accessories ?? []).join("\n"),
        notes: savedVehicle.notes ?? "",
      });
      setImages(savedVehicle.gallery_images);
    } else {
      setForm(emptyForm(defaultCategory));
      setImages([]);
      setCharter(emptyCharter());
      setCharterReady(true);
    }
    setFormReady(true);
  }, [open, isEdit, savedVehicle, listedVehicle, lookupLoading, defaultCategory]);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Photos from the file picker or dropped on the upload area; non-images are skipped and the total stays at 20
  const addPhotos = (files: File[]) => {
    const photos = files.filter((file) => file.type.startsWith("image/"));
    if (photos.length < files.length) toast.error("Only image files can be added");
    const remaining = 20 - images.length - newFiles.length;
    if (photos.length > remaining) toast.error(`You can add ${Math.max(0, remaining)} more photos`);
    const added = photos.slice(0, Math.max(0, remaining));
    if (!added.length) return;
    setNewFiles((prev) => [...prev, ...added]);
  };
  const [dragging, setDragging] = useState(false);

  const toggleFeature = (feature: VehicleFeature) =>
    set("features", form.features.includes(feature) ? form.features.filter((f) => f !== feature) : [...form.features, feature]);

  const validateStep = (target: number) => {
    if (target === 0) {
      if (!form.make.trim() || !form.model.trim() || !form.vehicle_class.trim() || !form.plate_number.trim()) {
        toast.error("Make, model, vehicle class and plate number are required");
        return false;
      }
      if (!(Number(form.seat_count) >= 1 && Number(form.seat_count) <= 60)) {
        toast.error("Seats must be between 1 and 60");
        return false;
      }
    }
    if (target === 1) {
      if (images.length + newFiles.length > 20) {
        toast.error("You can add up to 20 photos");
        return false;
      }
    }
    if (target === 3) {
      const total = Number(form.total_units);
      const available = Number(form.available_units);
      const outOfService = Number(form.out_of_service_units || 0);
      if (!(total >= 1)) {
        toast.error("Total units must be at least 1");
        return false;
      }
      if (available < 0 || outOfService < 0 || available + outOfService > total) {
        toast.error("Available and out-of-service units can't add up to more than the total");
        return false;
      }
      if (!charter.enabled && !(Number(form.base_price) > 0)) {
        toast.error("Enter a base price");
        return false;
      }
      if (form.base_price && !(Number(form.base_price) > 0)) {
        toast.error("Base price must be more than 0");
        return false;
      }
      const charterError = validateCharter(charter);
      if (charterError) {
        toast.error(charterError);
        return false;
      }
      const discount = form.discount_percentage ? Number(form.discount_percentage) : undefined;
      if (discount !== undefined && (discount < 0 || discount > 100)) {
        toast.error("Discount must be between 0 and 100%");
        return false;
      }
    }
    if (target === 4) {
      const accessories = parseAccessories(form.accessories);
      if (accessories.length > MAX_ACCESSORIES) {
        toast.error(`Add up to ${MAX_ACCESSORIES} accessories (you have ${accessories.length})`);
        return false;
      }
      const tooLong = accessories.find((item) => item.length > MAX_ACCESSORY_LENGTH);
      if (tooLong) {
        toast.error(`Keep each accessory to ${MAX_ACCESSORY_LENGTH} characters: "${tooLong.slice(0, 30)}…"`);
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (validateStep(step)) {
      setStep((current) => Math.min(current + 1, STEPS.length - 1));
    }
  };

  const handleSubmit = async () => {
    // This is only called by the final Step 5 Save/Add button.
    if (!validateStep(0) || !validateStep(1) || !validateStep(3) || !validateStep(4)) return;
    const accessories = parseAccessories(form.accessories);

    let galleryImages = images;
    if (newFiles.length) {
      setIsUploading(true);
      try {
        galleryImages = [...images, ...(await uploadAccommodationFiles(newFiles))];
      } catch (error) {
        toast.error("Could not upload photos", {
          description: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      } finally {
        setIsUploading(false);
      }
    }

    const payload: VehiclePayload = {
      make: form.make.trim(),
      model: form.model.trim(),
      vehicle_class: form.vehicle_class.trim(),
      company_name: form.company_name.trim() || undefined,
      plate_number: form.plate_number.trim().toUpperCase(),
      category: form.category,
      seat_count: Number(form.seat_count),
      features: form.features,
      gallery_images: galleryImages,
      color: form.color.trim() || undefined,
      doors: form.doors ? Number(form.doors) : undefined,
      drivetrain: form.drivetrain.trim() || undefined,
      engine: form.engine.trim() || undefined,
      luggage_capacity: form.luggage_capacity ? Number(form.luggage_capacity) : undefined,
      window_tint: form.window_tint.trim() || undefined,
      child_seat_available: form.child_seat_available,
      // An empty list is ignored by the API, so clearing a saved list sends null
      accessories: accessories.length ? accessories : isEdit ? null : undefined,
      notes: form.notes.trim() || undefined,
      total_units: Number(form.total_units),
      available_units: Number(form.available_units),
      out_of_service_units: Number(form.out_of_service_units || 0),
      base_price_kobo: Number(form.base_price) > 0 ? toKobo(Number(form.base_price)) : undefined,
      ...(charter.enabled && charterReady ? { charter_pricing: toCharterPayload(charter) } : {}),
      discount_percentage: form.discount_percentage ? Number(form.discount_percentage) : undefined,
      description: form.description.trim() || undefined,
      is_active: form.is_active,
    };

    const onSuccess = () => onOpenChange(false);
    if (vehicle) update.mutate({ id: vehicle.id, payload }, { onSuccess });
    else create.mutate(payload, { onSuccess });
  };

  const isSaving = isUploading || create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto p-0">
        <div className="flex items-start justify-between border-b px-6 py-5">
          <DialogHeader>
            <DialogTitle className="text-2xl text-slate-900">{isEdit ? "Edit Vehicle" : "Add Vehicle"}</DialogTitle>
            <DialogDescription>{isEdit ? "Update this vehicle's listing." : "List a vehicle for charter and start earning on MyPal Mobility."}</DialogDescription>
          </DialogHeader>
          {isEdit && <span className="rounded-full border px-3 py-1 text-xs text-slate-500">Editing existing vehicle</span>}
        </div>

        <div className="flex items-center px-6 py-4 md:hidden">
          {STEPS.map((label, index) => (
            <button
              key={label}
              type="button"
              onClick={() => index <= step && setStep(index)}
              className={cn("flex flex-1 items-center", index === STEPS.length - 1 && "flex-none")}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  index < step
                    ? "bg-orange-600 text-white"
                    : index === step
                      ? "bg-orange-600 text-white"
                      : "bg-slate-100 text-slate-500"
                )}
              >
                {index < step ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className={cn("ml-2 whitespace-nowrap text-sm", index === step ? "font-semibold text-orange-600" : "text-slate-600")}>
                {label}
              </span>
              {index < STEPS.length - 1 && <span className={cn("mx-3 h-px flex-1", index < step ? "bg-orange-300" : "bg-slate-200")} />}
            </button>
          ))}
        </div>
        <div className="hidden px-4 py-4 md:block">
          <div className="flex items-center" aria-label="Vehicle form progress">
            {STEPS.map((label, index) => (
              <div key={label} className="flex min-w-0 flex-1 items-center last:flex-none">
                <button
                  type="button"
                  aria-label={`Step ${index + 1}: ${label}${index === step ? ", current step" : ""}`}
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => index <= step && setStep(index)}
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                    index <= step ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-500"
                  )}
                >
                  {index < step ? <Check className="h-4 w-4" /> : index + 1}
                </button>
                {index < STEPS.length - 1 && (
                  <span className={cn("mx-1 h-px min-w-1 flex-1", index < step ? "bg-orange-300" : "bg-slate-200")} />
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-center text-sm font-medium text-slate-700">
            Step {step + 1} of {STEPS.length}: <span className="text-orange-600">{STEPS[step]}</span>
          </p>
        </div>

        <form
          onSubmit={(event) => event.preventDefault()}
          onKeyDown={(event) => {
            if (event.key === "Enter" && step !== STEPS.length - 1) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
        >
          {!formReady && (
            <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-slate-500" role="status">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading vehicle…
            </div>
          )}
          <div className={cn("px-6 pb-6", !formReady && "hidden")}>
            {step === 0 && (
              <Section title="Vehicle Details" description="Tell us about the vehicle you want to add.">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
                  <Field label="Make"><Input value={form.make} onChange={(e) => set("make", e.target.value)} placeholder="e.g. Toyota" /></Field>
                  <Field label="Model"><Input value={form.model} onChange={(e) => set("model", e.target.value)} placeholder="e.g. Camry" /></Field>
                  <Field label="Vehicle class"><Input value={form.vehicle_class} onChange={(e) => set("vehicle_class", e.target.value)} placeholder="e.g. Executive" /></Field>
                  <Field label="Registration / plate number"><Input value={form.plate_number} onChange={(e) => set("plate_number", e.target.value)} placeholder="e.g. ABC 123 XY" /></Field>
                  <Field label="Category"><Input value={MOBILITY_CATEGORIES.find((c) => c.id === form.category)?.title ?? ""} disabled /></Field>
                  <Field label="Seating capacity">
                    <div className="flex h-11 items-center overflow-hidden rounded-lg border">
                      <button type="button" className="h-full px-4 text-slate-500" onClick={() => set("seat_count", String(Math.max(1, Number(form.seat_count) - 1)))}>−</button>
                      <span className="flex-1 text-center text-sm font-medium">{form.seat_count}</span>
                      <button type="button" className="h-full px-4 text-slate-500" onClick={() => set("seat_count", String(Math.min(60, Number(form.seat_count) + 1)))}>+</button>
                    </div>
                  </Field>
                  <Field label="Company name (optional)"><Input value={form.company_name} onChange={(e) => set("company_name", e.target.value)} placeholder="Shown on the booking card" /></Field>
                </div>
              </Section>
            )}

            {step === 1 && (
              <Section title="Add Vehicle Photos" description="Upload clear, high-quality photos from multiple angles to attract more bookings.">
                <div className="mb-4 flex justify-end">
                  <div className="flex max-w-sm items-start gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-700">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    Add up to 20 photos. The first photo is used as the cover.
                  </div>
                </div>
                <Field label="Cover photo">
                  <div className="grid grid-cols-[1fr_260px] gap-4 md:grid-cols-1">
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "copy";
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        addPhotos(Array.from(e.dataTransfer.files));
                      }}
                      className={cn(
                        "flex min-h-44 flex-col items-center justify-center rounded-xl border-2 border-dashed text-sm transition-colors",
                        dragging ? "border-orange-400 bg-orange-50" : "border-blue-300 bg-blue-50/30"
                      )}
                    >
                      <span className="mb-3 rounded-full bg-blue-100 p-3 text-blue-600"><ImagePlus className="h-5 w-5" /></span>
                      <span className="font-medium">{dragging ? "Drop photos to add them" : "Drag and drop photos here, or click to upload"}</span>
                      <span className="mt-1 text-xs text-slate-500">PNG, JPG or JPEG · Max 20 photos</span>
                    </button>
                    {/* Suggested shots only: we can't tell which angle a photo shows, so nothing is ticked */}
                    <div className="rounded-xl border bg-slate-50 p-4">
                      <p className="mb-3 text-sm font-semibold">Suggested photos</p>
                      <ul className="space-y-2 text-sm text-slate-600">
                        {["Front view", "Rear view", "Side view", "Interior", "Cargo or luggage space"].map((label) => (
                          <li key={label} className="flex items-center gap-2">
                            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                            {label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Field>
                <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => {
                  addPhotos(Array.from(e.target.files ?? []));
                  e.target.value = "";
                }} />
                {(images.length > 0 || previews.length > 0) && (
                  <div className="mt-4 grid grid-cols-5 gap-3 lg:grid-cols-4 md:grid-cols-2">
                    {images.map((url, index) => (
                      <PhotoCard
                        key={url}
                        src={url}
                        index={index}
                        onRemove={() => setImages((prev) => prev.filter((item) => item !== url))}
                      />
                    ))}
                    {previews.map((url, index) => (
                      <PhotoCard
                        key={url}
                        src={url}
                        index={images.length + index}
                        onRemove={() => setNewFiles((prev) => prev.filter((_, i) => i !== index))}
                      />
                    ))}
                  </div>
                )}
              </Section>
            )}

            {step === 2 && (
              <Section title="Vehicle Features" description="Select the features and specifications available on this vehicle.">
                <div className="grid grid-cols-[1fr_280px] gap-4 lg:grid-cols-1">
                  <div className="space-y-4">
                    <Panel title="Vehicle specifications">
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-1">
                        <Field label="Color"><Input value={form.color} onChange={(e) => set("color", e.target.value)} placeholder="e.g. Black" /></Field>
                        <Field label="Doors"><Input type="number" min={1} value={form.doors} onChange={(e) => set("doors", e.target.value)} placeholder="e.g. 4" /></Field>
                        <Field label="Drivetrain"><Input value={form.drivetrain} onChange={(e) => set("drivetrain", e.target.value)} placeholder="e.g. FWD" /></Field>
                        <Field label="Engine"><Input value={form.engine} onChange={(e) => set("engine", e.target.value)} placeholder="e.g. 2.5L" /></Field>
                      </div>
                    </Panel>
                    <Panel title="Features & Amenities">
                      <div className="grid grid-cols-3 gap-3 md:grid-cols-2">
                        {(Object.keys(VEHICLE_FEATURE_LABELS) as VehicleFeature[]).map((feature) => {
                          const selected = form.features.includes(feature);
                          return (
                            <button
                              type="button"
                              key={feature}
                              onClick={() => toggleFeature(feature)}
                              className={cn(
                                "flex h-16 items-center justify-between rounded-lg border px-3 text-left text-sm",
                                selected ? "border-orange-200 bg-orange-50 text-slate-900" : "text-slate-600"
                              )}
                            >
                              {VEHICLE_FEATURE_LABELS[feature]}
                              <span className={cn("flex h-5 w-5 items-center justify-center rounded", selected ? "bg-orange-600 text-white" : "border border-slate-300")}>
                                {selected && <Check className="h-3 w-3" />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </Panel>
                  </div>
                  <Panel title="Comfort & Convenience">
                    <Field label="Luggage capacity">
                      <div className="flex h-10 items-center rounded-lg border">
                        <button type="button" className="h-full px-3" onClick={() => set("luggage_capacity", String(Math.max(0, Number(form.luggage_capacity || 0) - 1)))}>−</button>
                        <span className="flex-1 text-center text-sm">{form.luggage_capacity || "0"}</span>
                        <button type="button" className="h-full px-3" onClick={() => set("luggage_capacity", String(Number(form.luggage_capacity || 0) + 1))}>+</button>
                      </div>
                    </Field>
                    <Field label="Window tint"><Input value={form.window_tint} onChange={(e) => set("window_tint", e.target.value)} placeholder="e.g. Factory tint" /></Field>
                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <span className="text-sm font-medium">Child seat available</span>
                      <Switch checked={form.child_seat_available} onCheckedChange={(value) => set("child_seat_available", value)} />
                    </div>
                  </Panel>
                </div>
              </Section>
            )}

            {step === 3 && (
              <Section title="Availability & Pricing" description="Set your availability, rental price and optional charter pricing.">
                <div className="grid grid-cols-[1fr_360px] gap-4 lg:grid-cols-1">
                  <div className="space-y-4">
                    <Panel title="Inventory and pricing">
                      <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
                        <Field label={charter.enabled ? "Base price (₦, optional with charter)" : "Base price (₦)"}>
                          <Input type="number" min={0} value={form.base_price} onChange={(e) => set("base_price", e.target.value)} placeholder="e.g. 9500" />
                        </Field>
                        <Field label="Discount % (optional)">
                          <Input type="number" min={0} max={100} value={form.discount_percentage} onChange={(e) => set("discount_percentage", e.target.value)} placeholder="e.g. 10" />
                        </Field>
                        <Field label="Total units"><Input type="number" min={1} value={form.total_units} onChange={(e) => set("total_units", e.target.value)} /></Field>
                        <Field label="Available units"><Input type="number" min={0} value={form.available_units} onChange={(e) => set("available_units", e.target.value)} /></Field>
                        <Field label="Out of service units"><Input type="number" min={0} value={form.out_of_service_units} onChange={(e) => set("out_of_service_units", e.target.value)} /></Field>
                      </div>
                    </Panel>
                    <CharterPricingSection value={charter} onChange={setCharter} lockedOn={isEdit && savedCharter?.enabled === true} loading={isEdit && !charterReady && lookupLoading} disabled={isEdit && !charterReady} />
                    {isEdit && !charterReady && !lookupLoading && <p className="text-xs text-slate-500">Charter pricing couldn&apos;t be loaded, so it won&apos;t be changed.</p>}
                  </div>
                  <Panel title="Listing status">
                    <div className="flex items-center justify-between rounded-lg border p-3">
                      <div><p className="text-sm font-medium">Visible to riders</p><p className="text-xs text-slate-500">Show this vehicle in bookings.</p></div>
                      <Switch checked={form.is_active} onCheckedChange={(value) => set("is_active", value)} />
                    </div>
                  </Panel>
                </div>
              </Section>
            )}

            {step === 4 && (
              <Section title="Additional Details" description="Complete any extra information that should appear with this vehicle.">
                <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
                  <Field label="Accessories (optional)">
                    <Textarea value={form.accessories} onChange={(e) => set("accessories", e.target.value)} placeholder={"One per line, e.g.\nPhone holder\nTissue box"} rows={5} />
                    <p className="mt-1 text-xs text-slate-500">One per line, up to {MAX_ACCESSORIES} items of {MAX_ACCESSORY_LENGTH} characters each.</p>
                  </Field>
                  <Field label="Description (optional)">
                    <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} placeholder="Describe the vehicle and the experience it provides." rows={5} />
                  </Field>
                  <Field label="Internal notes (optional)">
                    <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Operational notes for this vehicle" rows={5} />
                  </Field>
                </div>
              </Section>
            )}
          </div>

          <DialogFooter className="flex-row justify-between border-t px-6 py-4">
            {step > 0 ? (
              <Button type="button" variant="outline" onClick={() => setStep((current) => current - 1)} className="gap-2">
                <ArrowLeft className="h-4 w-4" /> Previous
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            )}
            {step < STEPS.length - 1 ? (
              <Button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  goNext();
                }}
                className="gap-2 bg-orange-600 hover:bg-orange-700"
                disabled={!formReady}
              >
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => void handleSubmit()}
                className="gap-2 bg-orange-600 hover:bg-orange-700"
                disabled={isSaving || !formReady}
              >
                {isUploading ? "Uploading photos…" : isSaving ? "Saving…" : isEdit ? "Save changes" : "Add vehicle"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-white p-5">
      <h3 className="text-xl font-bold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{description}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="space-y-4 rounded-xl border p-4"><h4 className="text-sm font-bold text-slate-900">{title}</h4>{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label className="text-sm font-medium text-slate-900">{label}</Label>{children}</div>;
}

function PhotoCard({ src, index, onRemove }: { src: string; index: number; onRemove: () => void }) {
  return (
    <div className="relative h-28 overflow-hidden rounded-lg border">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={index === 0 ? "Vehicle cover" : `Vehicle photo ${index + 1}`} className="h-full w-full object-cover" />
      {index === 0 && <span className="absolute bottom-2 left-2 rounded bg-slate-900/75 px-2 py-1 text-xs text-white">Cover</span>}
      <button type="button" aria-label="Remove photo" onClick={onRemove} className="absolute right-1 top-1 rounded-full bg-slate-900/70 p-1 text-white"><X className="h-3 w-3" /></button>
    </div>
  );
}
