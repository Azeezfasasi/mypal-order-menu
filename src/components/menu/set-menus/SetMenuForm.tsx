"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronUp, FileText, ImageIcon, Link2, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { setMenuError, SetMenusApi } from "@/services/api/set-menus-api";
import {
  SET_MENU_BADGE_LABELS,
  SET_MENU_DAYS,
  type SetMenu,
  type SetMenuBadge,
  type SetMenuCourse,
  type SetMenuDay,
  type SetMenuFileType,
  type SetMenuPayload,
  type SetMenuSource,
} from "@/types/set-menu-types";
import { DAY_SHORT, missingField, missingText, WEEKDAYS, WEEKENDS } from "./set-menu-utils";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const NO_BADGE = "none";

type DaysPreset = "all" | "weekdays" | "weekends" | "custom";

interface FormState {
  name: string;
  shortDescription: string;
  courses: string;
  experienceTag: string;
  badge: SetMenuBadge | "";
  /** Whole naira, digits only */
  price: string;
  daysPreset: DaysPreset;
  days: SetMenuDay[];
  startTime: string;
  endTime: string;
  /** "YYYY-MM-DD" */
  availableFrom: string;
  availableUntil: string;
  source: SetMenuSource | "";
  fileUrl: string;
  fileType: SetMenuFileType | "";
  fileName: string;
  fileSize: number | null;
  link: string;
  coverUrl: string;
  courseItems: SetMenuCourse[];
}

const EMPTY: FormState = {
  name: "",
  shortDescription: "",
  courses: "",
  experienceTag: "",
  badge: "",
  price: "",
  daysPreset: "all",
  days: [...SET_MENU_DAYS],
  startTime: "",
  endTime: "",
  availableFrom: "",
  availableUntil: "",
  source: "FILE",
  fileUrl: "",
  fileType: "",
  fileName: "",
  fileSize: null,
  link: "",
  coverUrl: "",
  courseItems: [],
};

const sameDays = (a: SetMenuDay[], b: SetMenuDay[]) => a.length === b.length && b.every((d) => a.includes(d));
const presetOf = (days: SetMenuDay[]): DaysPreset =>
  !days.length || sameDays(days, SET_MENU_DAYS) ? "all" : sameDays(days, WEEKDAYS) ? "weekdays" : sameDays(days, WEEKENDS) ? "weekends" : "custom";
const daysFor = (preset: DaysPreset, custom: SetMenuDay[]) =>
  preset === "all" ? [...SET_MENU_DAYS] : preset === "weekdays" ? WEEKDAYS : preset === "weekends" ? WEEKENDS : custom;

/** "YYYY-MM-DD" in Lagos for an ISO time */
const lagosDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }) : "");

/** The file name at the end of an uploaded URL */
const fileNameOf = (url: string) => decodeURIComponent(url.split("/").pop() ?? url);

const toForm = (m: SetMenu): FormState => ({
  name: m.name ?? "",
  shortDescription: m.short_description ?? "",
  courses: m.courses ? String(m.courses) : "",
  experienceTag: m.experience_tag ?? "",
  badge: m.badge ?? "",
  price: m.price_per_person_kobo ? String(Math.round(m.price_per_person_kobo / 100)) : "",
  daysPreset: presetOf(m.available_days),
  days: m.available_days.length ? m.available_days : [...SET_MENU_DAYS],
  startTime: m.start_time ?? "",
  endTime: m.end_time ?? "",
  availableFrom: lagosDay(m.available_from),
  availableUntil: lagosDay(m.available_until),
  source: m.menu_source ?? "FILE",
  fileUrl: m.menu_file_url ?? "",
  fileType: m.menu_file_type ?? "",
  fileName: m.menu_file_url ? fileNameOf(m.menu_file_url) : "",
  fileSize: null,
  link: m.menu_link ?? "",
  coverUrl: m.cover_image_url ?? "",
  courseItems: m.course_items ?? [],
});

/** Start of the day in Lagos (UTC+1), so a date picked here means that day locally */
const startOfDay = (day: string) => `${day}T00:00:00+01:00`;
const endOfDay = (day: string) => `${day}T23:59:59+01:00`;

/** Every field, with empties as null (PATCH clears them) */
const toPayload = (f: FormState): SetMenuPayload => {
  const text = (v: string) => v.trim() || null;
  const courseItems = f.courseItems
    .map((c) => ({
      course_name: c.course_name.trim(),
      dishes: c.dishes.filter((d) => d.name.trim()).map((d) => ({ name: d.name.trim(), ...(d.description?.trim() ? { description: d.description.trim() } : {}) })),
    }))
    .filter((c) => c.course_name && c.dishes.length);
  return {
    name: f.name.trim(),
    short_description: text(f.shortDescription),
    courses: f.courses ? Number(f.courses) : null,
    course_items: courseItems.length ? courseItems : null,
    experience_tag: text(f.experienceTag),
    badge: f.badge || null,
    price_per_person_kobo: f.price ? Number(f.price) * 100 : null,
    available_days: daysFor(f.daysPreset, f.days),
    start_time: f.startTime || null,
    end_time: f.endTime || null,
    available_from: f.availableFrom ? startOfDay(f.availableFrom) : null,
    available_until: f.availableUntil ? endOfDay(f.availableUntil) : null,
    menu_source: f.source || null,
    menu_file_url: f.source === "FILE" ? f.fileUrl || null : null,
    menu_file_type: f.source === "FILE" ? f.fileType || null : null,
    menu_link: f.source === "LINK" ? text(f.link) : null,
    cover_image_url: f.coverUrl || null,
  };
};

/** A new draft only sends what's filled in */
const withoutEmpties = (p: SetMenuPayload): SetMenuPayload =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null && v !== "")) as SetMenuPayload;

/** What publishing needs, keyed like the API's missing list */
const publishProblems = (f: FormState): string[] => {
  const out: string[] = [];
  if (!f.name.trim()) out.push("name");
  if (!f.shortDescription.trim()) out.push("short_description");
  if (!f.courses) out.push("courses");
  if (!(Number(f.price) > 0)) out.push("price_per_person_kobo");
  if (!daysFor(f.daysPreset, f.days).length) out.push("available_days");
  if (!f.startTime) out.push("start_time");
  if (!f.endTime) out.push("end_time");
  if (f.source === "FILE" && !f.fileUrl) out.push("menu_file_url");
  if (f.source === "LINK" && !/^https:\/\/\S+\.\S+/.test(f.link.trim())) out.push("menu_link");
  if (f.availableFrom && f.availableUntil && f.availableUntil < f.availableFrom) out.push("available_until");
  return out;
};

const PROBLEM_TEXT: Record<string, string> = {
  menu_link: "Add a menu link that starts with https://",
  available_until: "The end date must be after the start date",
};

/** Create Set Menu / Edit Set Menu (FE-48 design: side panel) */
export function SetMenuForm({ open, onOpenChange, menuId }: { open: boolean; onOpenChange: (open: boolean) => void; menuId: string | null }) {
  const { data: menu, isLoading } = SetMenusApi.useSetMenu(open ? menuId : null);
  const save = SetMenusApi.useSaveSetMenu();
  const upload = SetMenusApi.useUploadSetMenuFile();

  const [form, setForm] = useState<FormState>(EMPTY);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [action, setAction] = useState<"draft" | "publish" | null>(null);
  const [uploading, setUploading] = useState<"menu" | "cover" | null>(null);
  const [showCourses, setShowCourses] = useState(false);
  const filled = useRef<string | null>(null);

  // Fill the form once per opened menu
  useEffect(() => {
    if (!open) {
      filled.current = null;
      return;
    }
    const key = menuId ?? "new";
    if (filled.current === key) return;
    if (menuId && !menu) return;
    filled.current = key;
    const next = menuId && menu ? toForm(menu) : EMPTY;
    setForm(next);
    setShowCourses(next.courseItems.length > 0);
    setInvalid([]);
  }, [open, menuId, menu]);

  const set = (patch: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...patch }));
    if (invalid.length) setInvalid([]);
  };
  const bad = (...keys: string[]) => keys.some((k) => invalid.includes(k));

  const isDraft = !menu || menu.status === "DRAFT";
  const loading = Boolean(menuId) && (isLoading || !menu);

  const pickFile = async (file: File | undefined, kind: "menu" | "cover") => {
    if (!file) return;
    const okType = kind === "menu" ? /^(image\/(jpeg|png)|application\/pdf)$/.test(file.type) : /^image\/(jpeg|png)$/.test(file.type);
    if (!okType) return toast.error(kind === "menu" ? "Upload a JPG, PNG or PDF" : "Upload a JPG or PNG photo");
    if (file.size > MAX_FILE_BYTES) return toast.error("The file is larger than 10MB");
    setUploading(kind);
    try {
      const res = await upload.mutateAsync(file);
      if (kind === "menu") set({ fileUrl: res.url, fileType: res.file_type, fileName: res.file_name || file.name, fileSize: res.size_bytes ?? file.size });
      else set({ coverUrl: res.url });
    } catch (error) {
      toast.error(setMenuError(error).message);
    } finally {
      setUploading(null);
    }
  };

  const submit = async (publish: boolean) => {
    if (!form.name.trim()) {
      setInvalid(["name"]);
      return toast.error("Give the set menu a name");
    }
    if (publish) {
      const problems = publishProblems(form);
      if (problems.length) {
        setInvalid(problems);
        return toast.error(PROBLEM_TEXT[problems[0]] ?? "Fill in the highlighted fields before publishing");
      }
    } else if (form.source === "LINK" && form.link.trim() && !/^https:\/\//.test(form.link.trim())) {
      setInvalid(["menu_link"]);
      return toast.error(PROBLEM_TEXT.menu_link);
    }
    setAction(publish ? "publish" : "draft");
    try {
      const full = toPayload(form);
      const payload: SetMenuPayload = menuId ? full : withoutEmpties(full);
      // Publishing sends ACTIVE; the API makes it SCHEDULED when the start date is in the future
      if (isDraft) payload.status = publish ? "ACTIVE" : "DRAFT";
      if (menuId && !isDraft) delete payload.status;
      const saved = await save.mutateAsync({ id: menuId ?? undefined, payload });
      toast.success(
        !publish
          ? `${saved.name} saved as a draft`
          : saved.status === "SCHEDULED"
            ? `${saved.name} is scheduled`
            : isDraft
              ? `${saved.name} is published`
              : `${saved.name} updated`
      );
      onOpenChange(false);
    } catch (error) {
      const { message, problems } = setMenuError(error);
      if (problems.length) {
        setInvalid(problems.map(missingField));
        toast.error(/required/.test(problems.join(" ")) ? `Add the ${missingText(problems)} before publishing` : problems.join(". "));
      } else toast.error(message);
    } finally {
      setAction(null);
    }
  };

  const days = daysFor(form.daysPreset, form.days);
  const busy = action !== null || uploading !== null;

  return (
    <Sheet open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <SheetContent className="flex w-full max-w-[520px] flex-col gap-0 p-0 sm:max-w-full">
        <SheetHeader className="border-b border-gray-100 px-6 py-5 text-left">
          <SheetTitle>{menuId ? "Edit Set Menu" : "Create Set Menu"}</SheetTitle>
          <SheetDescription>Add a curated dining experience with a menu image or link for your customers.</SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <Field label="Set Menu Name" required invalid={bad("name")}>
              <Input
                value={form.name}
                maxLength={100}
                onChange={(e) => set({ name: e.target.value })}
                placeholder="e.g. The Signature Experience"
                aria-label="Set Menu Name"
                className={cn(bad("name") && "border-red-400")}
              />
            </Field>

            <Field label="Short Description" required invalid={bad("short_description")}>
              <Textarea
                value={form.shortDescription}
                maxLength={200}
                rows={3}
                onChange={(e) => set({ shortDescription: e.target.value })}
                placeholder="What makes this experience special"
                aria-label="Short Description"
                className={cn("resize-none", bad("short_description") && "border-red-400")}
              />
              <p className="mt-1 text-right text-xs text-gray-400">{form.shortDescription.length}/200</p>
            </Field>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
              <Field label="Number of Courses" required invalid={bad("courses")}>
                <Select value={form.courses} onValueChange={(courses) => set({ courses })}>
                  <SelectTrigger aria-label="Number of Courses" className={cn(bad("courses") && "border-red-400")}>
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 20 }, (_, i) => String(i + 1)).map((n) => (
                      <SelectItem key={n} value={n}>
                        {n} {n === "1" ? "Course" : "Courses"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Experience Tag">
                <Input
                  value={form.experienceTag}
                  maxLength={100}
                  onChange={(e) => set({ experienceTag: e.target.value })}
                  placeholder="e.g. Perfect for any occasion"
                  aria-label="Experience Tag"
                />
              </Field>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
              <Field label="Price per Person" required invalid={bad("price_per_person_kobo")}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">₦</span>
                  <Input
                    inputMode="numeric"
                    aria-label="Price per Person"
                    value={form.price ? Number(form.price).toLocaleString("en-NG") : ""}
                    onChange={(e) => set({ price: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })}
                    placeholder="e.g. 28,000"
                    className={cn("pl-7", bad("price_per_person_kobo") && "border-red-400")}
                  />
                </div>
              </Field>
              <Field label="Badge">
                <Select value={form.badge || NO_BADGE} onValueChange={(v) => set({ badge: v === NO_BADGE ? "" : (v as SetMenuBadge) })}>
                  <SelectTrigger aria-label="Badge">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_BADGE}>No badge</SelectItem>
                    {(Object.keys(SET_MENU_BADGE_LABELS) as SetMenuBadge[]).map((b) => (
                      <SelectItem key={b} value={b}>
                        {SET_MENU_BADGE_LABELS[b]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-gray-900">Availability</p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
                <Field label="Available Days" required invalid={bad("available_days")}>
                  <Select value={form.daysPreset} onValueChange={(v) => set({ daysPreset: v as DaysPreset, ...(v === "custom" ? { days: days } : {}) })}>
                    <SelectTrigger aria-label="Available Days" className={cn(bad("available_days") && "border-red-400")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Days</SelectItem>
                      <SelectItem value="weekdays">Weekdays (Mon – Fri)</SelectItem>
                      <SelectItem value="weekends">Weekends (Sat – Sun)</SelectItem>
                      <SelectItem value="custom">Custom days</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Operating Hours" required invalid={bad("start_time", "end_time")}>
                  <div className="flex items-center gap-2">
                    <Input
                      type="time"
                      value={form.startTime}
                      onChange={(e) => set({ startTime: e.target.value })}
                      aria-label="Opening time"
                      className={cn("min-w-0", bad("start_time") && "border-red-400")}
                    />
                    <span className="text-gray-400">–</span>
                    <Input
                      type="time"
                      value={form.endTime}
                      onChange={(e) => set({ endTime: e.target.value })}
                      aria-label="Closing time"
                      className={cn("min-w-0", bad("end_time") && "border-red-400")}
                    />
                  </div>
                </Field>
              </div>
              {form.daysPreset === "custom" && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Custom days">
                  {SET_MENU_DAYS.map((d) => {
                    const on = form.days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set({ days: on ? form.days.filter((x) => x !== d) : SET_MENU_DAYS.filter((x) => x === d || form.days.includes(x)) })}
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm",
                          on ? "border-orange-500 bg-orange-50 text-orange-700" : "border-gray-200 text-gray-600 hover:bg-gray-50"
                        )}
                      >
                        {DAY_SHORT[d]}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
                <Field label="Starts on" hint="Optional. A future date schedules the menu.">
                  <Input type="date" value={form.availableFrom} onChange={(e) => set({ availableFrom: e.target.value })} aria-label="Starts on" />
                </Field>
                <Field label="Ends on" hint="Optional" invalid={bad("available_until")}>
                  <Input
                    type="date"
                    value={form.availableUntil}
                    min={form.availableFrom || undefined}
                    onChange={(e) => set({ availableUntil: e.target.value })}
                    aria-label="Ends on"
                    className={cn(bad("available_until") && "border-red-400")}
                  />
                </Field>
              </div>
            </div>

            <Field label="Set Menu Source" required invalid={bad("menu_source", "menu_file_url", "menu_file_type", "menu_link")}>
              <div className="space-y-3">
                <SourceOption
                  selected={form.source === "FILE"}
                  onSelect={() => set({ source: "FILE" })}
                  icon={Upload}
                  title="Upload Menu File"
                  body="Upload an image or PDF of your set menu (JPG, PNG or PDF, max 10MB)"
                />
                <SourceOption
                  selected={form.source === "LINK"}
                  onSelect={() => set({ source: "LINK" })}
                  icon={Link2}
                  title="Add Menu Link"
                  body="Provide a link to your digital menu (e.g. https://rivera.com/set-menu)"
                />
                {form.source === "FILE" &&
                  (form.fileUrl ? (
                    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 text-[10px] font-bold text-red-600">
                        {form.fileType === "PDF" ? "PDF" : <ImageIcon className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <a href={form.fileUrl} target="_blank" rel="noreferrer" className="block truncate text-sm font-medium text-gray-900 hover:underline">
                          {form.fileName || "Menu file"}
                        </a>
                        {form.fileSize != null && <p className="text-xs text-gray-500">{(form.fileSize / (1024 * 1024)).toFixed(1)} MB</p>}
                      </div>
                      <button
                        type="button"
                        aria-label="Remove menu file"
                        onClick={() => set({ fileUrl: "", fileType: "", fileName: "", fileSize: null })}
                        className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <UploadBox
                      label="Choose menu file"
                      accept="image/jpeg,image/png,application/pdf"
                      busy={uploading === "menu"}
                      invalid={bad("menu_file_url", "menu_file_type", "menu_source")}
                      onFile={(f) => pickFile(f, "menu")}
                    />
                  ))}
                {form.source === "LINK" && (
                  <Input
                    value={form.link}
                    maxLength={500}
                    onChange={(e) => set({ link: e.target.value })}
                    placeholder="https://"
                    aria-label="Menu link"
                    className={cn(bad("menu_link", "menu_source") && "border-red-400")}
                  />
                )}
              </div>
            </Field>

            <Field label="Cover Photo" hint="Optional. Shown on the set menu card.">
              {form.coverUrl ? (
                <div className="relative h-36 overflow-hidden rounded-xl border border-gray-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.coverUrl} alt="Cover" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove cover photo"
                    onClick={() => set({ coverUrl: "" })}
                    className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-gray-600 shadow hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <UploadBox label="Choose cover photo" accept="image/jpeg,image/png" busy={uploading === "cover"} onFile={(f) => pickFile(f, "cover")} />
              )}
            </Field>

            <div className="rounded-xl border border-gray-200">
              <button
                type="button"
                onClick={() => setShowCourses((s) => !s)}
                className="flex w-full items-center justify-between px-4 py-3 text-left"
                aria-expanded={showCourses}
              >
                <span>
                  <span className="block text-sm font-semibold text-gray-900">Courses & Dishes</span>
                  <span className="block text-xs text-gray-500">Optional. Shown course by course on the set menu in the app.</span>
                </span>
                {showCourses ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
              </button>
              {showCourses && <CourseEditor courses={form.courseItems} onChange={(courseItems) => set({ courseItems })} />}
            </div>
          </div>
        )}

        <div className="flex gap-3 border-t border-gray-100 px-6 py-4">
          {isDraft && (
            <Button variant="outline" className="flex-1" disabled={busy || loading} onClick={() => submit(false)}>
              {action === "draft" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save as Draft
            </Button>
          )}
          <Button className="flex-1 bg-orange-600 text-white hover:bg-orange-700" disabled={busy || loading} onClick={() => submit(true)}>
            {action === "publish" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {isDraft ? (
              <>
                Publish Set Menu <Check className="ml-1.5 h-4 w-4" />
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, required, invalid, hint, children }: { label: string; required?: boolean; invalid?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className={cn("text-sm font-medium", invalid ? "text-red-600" : "text-gray-800")}>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </p>
      {children}
      {hint && <p className="text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

function SourceOption({
  selected,
  onSelect,
  icon: Icon,
  title,
  body,
}: {
  selected: boolean;
  onSelect: () => void;
  icon: typeof Upload;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors",
        selected ? "border-orange-500 bg-orange-50/50 ring-1 ring-orange-500" : "border-gray-200 hover:border-gray-300"
      )}
    >
      <span className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded-full border", selected ? "border-orange-600" : "border-gray-300")}>
        {selected && <span className="h-2 w-2 rounded-full bg-orange-600" />}
      </span>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-gray-900">{title}</span>
        <span className="block text-xs text-gray-500">{body}</span>
      </span>
    </button>
  );
}

function UploadBox({
  label,
  accept,
  busy,
  invalid,
  onFile,
}: {
  label: string;
  accept: string;
  busy: boolean;
  invalid?: boolean;
  onFile: (file: File | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className={cn(
          "flex w-full items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-5 text-sm font-medium text-gray-600 hover:bg-gray-50",
          invalid ? "border-red-400" : "border-gray-300"
        )}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
        {busy ? "Uploading…" : label}
      </button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        aria-label={label}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </>
  );
}

function CourseEditor({ courses, onChange }: { courses: SetMenuCourse[]; onChange: (courses: SetMenuCourse[]) => void }) {
  const update = (i: number, patch: Partial<SetMenuCourse>) => onChange(courses.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  return (
    <div className="space-y-4 border-t border-gray-100 px-4 py-4">
      {courses.map((course, i) => (
        <div key={i} className="space-y-2 rounded-lg bg-gray-50 p-3">
          <div className="flex items-center gap-2">
            <Input
              value={course.course_name}
              maxLength={100}
              onChange={(e) => update(i, { course_name: e.target.value })}
              placeholder={`Course ${i + 1}, e.g. Starter`}
              aria-label={`Course ${i + 1} name`}
              className="bg-white"
            />
            <button
              type="button"
              aria-label={`Remove course ${i + 1}`}
              onClick={() => onChange(courses.filter((_, j) => j !== i))}
              className="rounded p-1.5 text-gray-400 hover:bg-white hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          {course.dishes.map((dish, d) => (
            <div key={d} className="flex items-start gap-2 pl-3">
              <div className="flex-1 space-y-1.5">
                <Input
                  value={dish.name}
                  maxLength={120}
                  onChange={(e) => update(i, { dishes: course.dishes.map((x, k) => (k === d ? { ...x, name: e.target.value } : x)) })}
                  placeholder="Dish name"
                  aria-label={`Course ${i + 1} dish ${d + 1}`}
                  className="bg-white"
                />
                <Input
                  value={dish.description ?? ""}
                  maxLength={300}
                  onChange={(e) => update(i, { dishes: course.dishes.map((x, k) => (k === d ? { ...x, description: e.target.value } : x)) })}
                  placeholder="Description (optional)"
                  aria-label={`Course ${i + 1} dish ${d + 1} description`}
                  className="bg-white text-xs"
                />
              </div>
              <button
                type="button"
                aria-label={`Remove dish ${d + 1} from course ${i + 1}`}
                onClick={() => update(i, { dishes: course.dishes.filter((_, k) => k !== d) })}
                className="mt-2 rounded p-1 text-gray-400 hover:bg-white hover:text-red-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => update(i, { dishes: [...course.dishes, { name: "", description: "" }] })}
            className="ml-3 flex items-center gap-1 text-xs font-medium text-orange-600 hover:underline"
          >
            <Plus className="h-3.5 w-3.5" /> Add dish
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...courses, { course_name: "", dishes: [{ name: "", description: "" }] }])}
        className="flex items-center gap-1 text-sm font-medium text-orange-600 hover:underline"
      >
        <Plus className="h-4 w-4" /> Add course
      </button>
    </div>
  );
}
