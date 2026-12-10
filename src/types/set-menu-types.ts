// Fine dining Set Menus (FE-48; API BE-76). Prices are in kobo.

export type SetMenuStatus = "DRAFT" | "ACTIVE" | "SCHEDULED" | "PAUSED" | "ARCHIVED";
export type SetMenuBadge = "FEATURED" | "CHEFS_RECOMMENDATION" | "MOST_POPULAR";
export type SetMenuDay = "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN";
export type SetMenuSource = "FILE" | "LINK";
export type SetMenuFileType = "PDF" | "IMAGE";
export type SetMenuAction = "PAUSE" | "RESUME" | "ARCHIVE" | "RESTORE";

export const SET_MENU_DAYS: SetMenuDay[] = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export const SET_MENU_BADGE_LABELS: Record<SetMenuBadge, string> = {
  FEATURED: "Featured",
  CHEFS_RECOMMENDATION: "Chef's Recommendation",
  MOST_POPULAR: "Most Popular",
};

export const SET_MENU_STATUS_LABELS: Record<SetMenuStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  SCHEDULED: "Scheduled",
  PAUSED: "Paused",
  ARCHIVED: "Archived",
};

export interface SetMenuDish {
  name: string;
  description?: string | null;
}

export interface SetMenuCourse {
  course_name: string;
  dishes: SetMenuDish[];
}

export interface SetMenu {
  id: string;
  business_id: string;
  branch_id: string | null;
  name: string;
  short_description: string | null;
  courses: number | null;
  course_items: SetMenuCourse[] | null;
  experience_tag: string | null;
  badge: SetMenuBadge | null;
  price_per_person_kobo: number | null;
  available_days: SetMenuDay[];
  /** "HH:mm" */
  start_time: string | null;
  end_time: string | null;
  /** ISO; a future date makes a published menu Scheduled */
  available_from: string | null;
  available_until: string | null;
  menu_source: SetMenuSource | null;
  menu_file_url: string | null;
  menu_file_type: SetMenuFileType | null;
  menu_link: string | null;
  cover_image_url: string | null;
  status: SetMenuStatus;
  bookings_count: number;
  /** What publishing still needs, as sentences ("short_description is required") */
  missing: string[];
  created_at: string;
  updated_at: string;
}

/** POST takes DRAFT / ACTIVE / SCHEDULED; PATCH can't move a published menu back to DRAFT */
export type SetMenuPayload = Partial<{
  name: string;
  short_description: string | null;
  courses: number | null;
  course_items: SetMenuCourse[] | null;
  experience_tag: string | null;
  badge: SetMenuBadge | null;
  price_per_person_kobo: number | null;
  available_days: SetMenuDay[] | null;
  start_time: string | null;
  end_time: string | null;
  available_from: string | null;
  available_until: string | null;
  menu_source: SetMenuSource | null;
  menu_file_url: string | null;
  menu_file_type: SetMenuFileType | null;
  menu_link: string | null;
  cover_image_url: string | null;
  status: "DRAFT" | "ACTIVE" | "SCHEDULED";
}>;

export interface SetMenuStats {
  counts_by_status: Record<"active" | "draft" | "scheduled" | "paused" | "archived", number>;
  tabs: Record<"all" | "active" | "draft" | "scheduled" | "archived", number>;
  total_bookings: number;
}

export interface SetMenusParams {
  page?: number;
  limit?: number;
  status?: SetMenuStatus;
  search?: string;
  day?: SetMenuDay;
  badge?: SetMenuBadge;
}

export interface SetMenusPage {
  items: SetMenu[];
  meta: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrevious: boolean };
}

export interface SetMenuUpload {
  url: string;
  file_type: SetMenuFileType;
  file_name: string;
  size_bytes: number;
}
