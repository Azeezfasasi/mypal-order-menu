"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toKobo } from "@/services/api/mobility-api";
import type { CharterPricing, CharterPricingPayload } from "@/types/mobility-types";

/** One editable duration row. `key` is local; `id` is the API's (kept so edits update, not recreate) */
export interface DurationRow {
  key: string;
  id?: string;
  label: string;
  hours: string;
  weekday: string;
  weekend: string;
  is_active: boolean;
}

/** Charter pricing form state (BE-20). Money in naira, as typed. */
export interface CharterForm {
  enabled: boolean;
  weekday_hourly: string;
  weekend_hourly: string;
  min_hours: string;
  allow_custom: boolean;
  additional_hour: string;
  security_deposit: string;
  durations: DurationRow[];
}

const MAX_DURATIONS = 20;

/** Suggestions the business can add with one click; nothing is fixed */
const QUICK_DURATIONS = [
  { label: "6 hours", hours: 6 },
  { label: "12 hours", hours: 12 },
  { label: "24 hours", hours: 24 },
  { label: "1 week", hours: 168 },
];

let rowSeq = 0;
const newKey = () => `row-${Date.now()}-${rowSeq++}`;
const text = (n?: number) => (n === undefined || n === null ? "" : String(n));

export const emptyCharter = (): CharterForm => ({
  enabled: false,
  weekday_hourly: "",
  weekend_hourly: "",
  min_hours: "",
  allow_custom: false,
  additional_hour: "",
  security_deposit: "",
  durations: [],
});

export const charterFromVehicle = (c?: CharterPricing): CharterForm =>
  !c
    ? emptyCharter()
    : {
        enabled: c.enabled,
        weekday_hourly: text(c.weekday_hourly),
        weekend_hourly: text(c.weekend_hourly),
        min_hours: text(c.min_hours),
        allow_custom: c.allow_custom_duration,
        additional_hour: text(c.additional_hour),
        security_deposit: text(c.security_deposit),
        durations: c.durations.map((d) => ({
          key: newKey(),
          id: d.id,
          label: d.label,
          hours: String(d.hours),
          weekday: text(d.weekday_price),
          weekend: text(d.weekend_price),
          is_active: d.is_active,
        })),
      };

const num = (value: string) => (value.trim() === "" ? undefined : Number(value));
const koboOrUndefined = (value: string) => {
  const n = num(value);
  return n === undefined ? undefined : toKobo(n);
};

/** The same rules the API applies (BE-20 guide §2.4), so mistakes are caught before saving */
export const validateCharter = (form: CharterForm): string | null => {
  if (!form.enabled) return null;
  for (const [value, name] of [
    [form.weekday_hourly, "Weekday rate"],
    [form.weekend_hourly, "Weekend rate"],
    [form.additional_hour, "Additional-hour rate"],
    [form.security_deposit, "Security deposit"],
  ] as const) {
    const n = num(value);
    if (n !== undefined && !(n >= 0)) return `${name} must be 0 or more`;
  }
  const minHours = num(form.min_hours);
  if (minHours !== undefined && !(Number.isInteger(minHours) && minHours >= 1 && minHours <= 720))
    return "Minimum booking hours must be a whole number between 1 and 720";
  const hasHourly = (num(form.weekday_hourly) ?? 0) > 0 || (num(form.weekend_hourly) ?? 0) > 0;
  if (form.allow_custom && !hasHourly) return "An hourly rate is required to allow a custom charter duration";
  if (form.durations.length > MAX_DURATIONS) return `You can add up to ${MAX_DURATIONS} durations`;
  const seen = new Set<number>();
  for (const d of form.durations) {
    const name = d.label.trim() || `${d.hours || "?"} hours`;
    if (!d.label.trim()) return "Give every duration a label";
    const hours = Number(d.hours);
    if (!(Number.isInteger(hours) && hours >= 1 && hours <= 720))
      return `Duration "${name}" must be a whole number of hours between 1 and 720`;
    if (seen.has(hours)) return `Duplicate charter duration of ${hours} hours`;
    seen.add(hours);
    if (!((num(d.weekday) ?? 0) > 0) && !((num(d.weekend) ?? 0) > 0)) return `Duration "${name}" needs at least one price`;
  }
  if (form.durations.length === 0 && !hasHourly) return "Add at least one charter duration, or an hourly rate";
  return null;
};

/** Kobo payload. `durations` is the full list (with ids): the API replaces the list on edit. */
export const toCharterPayload = (form: CharterForm): CharterPricingPayload => ({
  weekday_hourly_kobo: koboOrUndefined(form.weekday_hourly),
  weekend_hourly_kobo: koboOrUndefined(form.weekend_hourly),
  min_hours: num(form.min_hours),
  allow_custom_duration: form.allow_custom,
  additional_hour_kobo: koboOrUndefined(form.additional_hour),
  security_deposit_kobo: koboOrUndefined(form.security_deposit),
  durations: form.durations.map((d, i) => ({
    ...(d.id ? { id: d.id } : {}),
    label: d.label.trim(),
    hours: Number(d.hours),
    weekday_price_kobo: koboOrUndefined(d.weekday),
    weekend_price_kobo: koboOrUndefined(d.weekend),
    is_active: d.is_active,
    sort_order: i,
  })),
});

interface CharterPricingSectionProps {
  value: CharterForm;
  onChange: (next: CharterForm) => void;
  /** Turning charter pricing off isn't offered once a vehicle has it: deactivate durations instead */
  lockedOn?: boolean;
  /** Still loading the vehicle's saved pricing */
  loading?: boolean;
  /** The saved pricing couldn't be loaded, so it can't be changed */
  disabled?: boolean;
}

/** "Charter pricing" in Add / Edit Vehicle (BE-20): hourly rates, rules and the business's own durations */
export function CharterPricingSection({ value, onChange, lockedOn, loading, disabled }: CharterPricingSectionProps) {
  const set = <K extends keyof CharterForm>(key: K, v: CharterForm[K]) => onChange({ ...value, [key]: v });
  const setRow = (key: string, patch: Partial<DurationRow>) =>
    set(
      "durations",
      value.durations.map((d) => (d.key === key ? { ...d, ...patch } : d))
    );
  const move = (index: number, by: -1 | 1) => {
    const next = [...value.durations];
    const [row] = next.splice(index, 1);
    next.splice(index + by, 0, row);
    set("durations", next);
  };
  const addRow = (preset?: { label: string; hours: number }) =>
    set("durations", [
      ...value.durations,
      { key: newKey(), label: preset?.label ?? "", hours: preset ? String(preset.hours) : "", weekday: "", weekend: "", is_active: true },
    ]);
  const usedHours = new Set(value.durations.map((d) => Number(d.hours)));

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-900">Charter pricing</p>
          <p className="text-xs text-gray-500">
            Set your own charter lengths and prices for this vehicle. Weekend prices apply when the charter starts on a Friday, Saturday
            or Sunday.
          </p>
        </div>
        {!lockedOn && (
          <Switch aria-label="Charter pricing" checked={value.enabled} onCheckedChange={(v) => set("enabled", v)} disabled={loading || disabled} />
        )}
      </div>

      {loading && <p className="text-xs text-gray-500">Loading this vehicle&apos;s charter pricing…</p>}

      {value.enabled && !loading && (
        <>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-1">
            <MoneyField label="Weekday rate per hour, Mon–Thu (₦)" value={value.weekday_hourly} onChange={(v) => set("weekday_hourly", v)} placeholder="e.g. 10000" />
            <MoneyField label="Weekend rate per hour, Fri–Sun (₦)" value={value.weekend_hourly} onChange={(v) => set("weekend_hourly", v)} placeholder="e.g. 12500" />
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-900">Minimum booking hours</Label>
              <Input type="number" min={1} max={720} value={value.min_hours} onChange={(e) => set("min_hours", e.target.value)} placeholder="e.g. 4" />
            </div>
            <MoneyField label="Additional hour rate (₦)" value={value.additional_hour} onChange={(v) => set("additional_hour", v)} placeholder="e.g. 10000" />
            <MoneyField label="Refundable security deposit (₦)" value={value.security_deposit} onChange={(v) => set("security_deposit", v)} placeholder="e.g. 50000" />
            <div className="flex items-center justify-between gap-3 rounded-lg border bg-gray-50 px-3 py-2">
              <div>
                <p className="text-sm font-medium text-gray-900">Allow custom duration</p>
                <p className="text-xs text-gray-500">Riders pick any length, priced per hour</p>
              </div>
              <Switch aria-label="Allow custom duration" checked={value.allow_custom} onCheckedChange={(v) => set("allow_custom", v)} />
            </div>
          </div>
          <p className="text-xs text-gray-500">The additional-hour rate and deposit are shown to riders; they aren&apos;t charged automatically yet.</p>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-medium text-gray-900">Durations ({value.durations.length})</Label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DURATIONS.filter((q) => !usedHours.has(q.hours)).map((q) => (
                  <button
                    key={q.hours}
                    type="button"
                    onClick={() => addRow(q)}
                    disabled={value.durations.length >= MAX_DURATIONS}
                    className="rounded-full border border-orange-200 px-2.5 py-0.5 text-xs font-medium text-orange-700 hover:bg-orange-50 disabled:opacity-50"
                  >
                    + {q.label}
                  </button>
                ))}
              </div>
            </div>

            {value.durations.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-center text-sm text-gray-500">
                No durations yet. Add the lengths you offer, e.g. 6 hours or 1 week.
              </p>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-[1.4fr_0.7fr_1fr_1fr_auto] gap-2 px-1 text-xs font-medium text-gray-500 md:hidden">
                  <span>Label</span>
                  <span>Hours</span>
                  <span>Weekday price (₦)</span>
                  <span>Weekend price (₦)</span>
                  <span className="w-[136px]">Active · order</span>
                </div>
                {value.durations.map((d, i) => (
                  <div
                    key={d.key}
                    data-testid="charter-duration-row"
                    className={cn(
                      "grid grid-cols-[1.4fr_0.7fr_1fr_1fr_auto] items-center gap-2 rounded-lg border p-2 md:grid-cols-2",
                      !d.is_active && "bg-gray-50 opacity-70"
                    )}
                  >
                    <Input aria-label="Duration label" value={d.label} onChange={(e) => setRow(d.key, { label: e.target.value })} placeholder="e.g. 6 hours" />
                    <Input aria-label="Hours" type="number" min={1} max={720} value={d.hours} onChange={(e) => setRow(d.key, { hours: e.target.value })} placeholder="6" />
                    <Input aria-label="Weekday price" type="number" min={0} value={d.weekday} onChange={(e) => setRow(d.key, { weekday: e.target.value })} placeholder="Weekday" />
                    <Input aria-label="Weekend price" type="number" min={0} value={d.weekend} onChange={(e) => setRow(d.key, { weekend: e.target.value })} placeholder="Same as weekday" />
                    <div className="flex items-center gap-1 md:col-span-2 md:justify-end">
                      <Switch aria-label={`${d.label || "Duration"} active`} checked={d.is_active} onCheckedChange={(v) => setRow(d.key, { is_active: v })} />
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                        <ArrowUp className="h-4 w-4" />
                      </Button>
                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label="Move down" disabled={i === value.durations.length - 1} onClick={() => move(i, 1)}>
                        <ArrowDown className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-red-600 hover:text-red-700"
                        aria-label="Remove duration"
                        onClick={() => set("durations", value.durations.filter((x) => x.key !== d.key))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => addRow()} disabled={value.durations.length >= MAX_DURATIONS}>
              <Plus className="h-4 w-4" /> Add duration
            </Button>
            <p className="text-xs text-gray-500">
              Turn a duration off to hide it from riders without deleting it. Removing one only affects new bookings.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function MoneyField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-medium text-gray-900">{label}</Label>
      <Input type="number" min={0} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
