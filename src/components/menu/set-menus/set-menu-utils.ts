import type { SetMenu, SetMenuAction, SetMenuDay, SetMenuStatus } from "@/types/set-menu-types";
import { SET_MENU_DAYS } from "@/types/set-menu-types";

export const DAY_SHORT: Record<SetMenuDay, string> = { MON: "Mon", TUE: "Tue", WED: "Wed", THU: "Thu", FRI: "Fri", SAT: "Sat", SUN: "Sun" };
export const DAY_LONG: Record<SetMenuDay, string> = {
  MON: "Monday",
  TUE: "Tuesday",
  WED: "Wednesday",
  THU: "Thursday",
  FRI: "Friday",
  SAT: "Saturday",
  SUN: "Sunday",
};

export const WEEKDAYS: SetMenuDay[] = ["MON", "TUE", "WED", "THU", "FRI"];
export const WEEKENDS: SetMenuDay[] = ["SAT", "SUN"];

/** "₦28,000" from kobo */
export const nairaFromKobo = (kobo?: number | null) =>
  kobo == null ? "—" : `₦${(kobo / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;

const sameDays = (a: SetMenuDay[], b: SetMenuDay[]) => a.length === b.length && b.every((d) => a.includes(d));

/** "All Days", "Mon – Fri", "Weekends", "Mon – Wed" for a run, otherwise "Mon, Wed, Fri" */
export const daysLabel = (days: SetMenuDay[]) => {
  if (!days.length) return "No days set";
  if (sameDays(days, SET_MENU_DAYS)) return "All Days";
  if (sameDays(days, WEEKDAYS)) return "Mon – Fri";
  if (sameDays(days, WEEKENDS)) return "Weekends";
  const idx = SET_MENU_DAYS.filter((d) => days.includes(d)).map((d) => SET_MENU_DAYS.indexOf(d));
  const run = idx.length > 2 && idx.every((n, i) => i === 0 || n === idx[i - 1] + 1);
  const ordered = idx.map((i) => DAY_SHORT[SET_MENU_DAYS[i]]);
  return run ? `${ordered[0]} – ${ordered[ordered.length - 1]}` : ordered.join(", ");
};

/** "10:00" → "10AM", "16:30" → "4:30PM" */
export const timeLabel = (hhmm?: string | null) => {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}${m ? `:${String(m).padStart(2, "0")}` : ""}${suffix}`;
};

export const hoursLabel = (m: Pick<SetMenu, "start_time" | "end_time">) =>
  m.start_time && m.end_time ? `${timeLabel(m.start_time)} – ${timeLabel(m.end_time)}` : "No hours set";

export const sourceLabel = (m: Pick<SetMenu, "menu_source" | "menu_file_type">) =>
  m.menu_source === "LINK" ? "Menu Link" : m.menu_source === "FILE" ? (m.menu_file_type === "PDF" ? "Menu (PDF)" : "Menu (Image)") : "No menu added";

export const STATUS_STYLES: Record<SetMenuStatus, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700",
  SCHEDULED: "bg-sky-50 text-sky-700",
  DRAFT: "bg-gray-100 text-gray-600",
  PAUSED: "bg-amber-50 text-amber-700",
  ARCHIVED: "bg-gray-100 text-gray-500",
};

/** Status actions the API allows from each status (a draft can only be archived) */
export const actionsFor = (status: SetMenuStatus): SetMenuAction[] => {
  switch (status) {
    case "ACTIVE":
    case "SCHEDULED":
      return ["PAUSE", "ARCHIVE"];
    case "PAUSED":
      return ["RESUME", "ARCHIVE"];
    case "DRAFT":
      return ["ARCHIVE"];
    case "ARCHIVED":
      return ["RESTORE"];
  }
};

export const ACTION_LABELS: Record<SetMenuAction, string> = {
  PAUSE: "Pause Menu",
  RESUME: "Resume Menu",
  ARCHIVE: "Archive Menu",
  RESTORE: "Restore Menu",
};

/** The API lists missing fields as sentences: "short_description is required" → "short_description" */
export const missingField = (sentence: string) => sentence.split(" ")[0];

const FIELD_LABELS: Record<string, string> = {
  name: "name",
  short_description: "short description",
  courses: "number of courses",
  price_per_person_kobo: "price per person",
  available_days: "available days",
  start_time: "opening time",
  end_time: "closing time",
  menu_source: "menu file or link",
  menu_file_url: "menu file",
  menu_file_type: "menu file",
  menu_link: "menu link",
};

/** "short description, price per person" for a toast */
export const missingText = (sentences: string[]) =>
  [...new Set(sentences.map((s) => FIELD_LABELS[missingField(s)] ?? missingField(s).replace(/_/g, " ")))].join(", ");
