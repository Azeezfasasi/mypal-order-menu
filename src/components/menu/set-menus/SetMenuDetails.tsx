"use client";

import { AlertCircle, CalendarDays, ChefHat, Clock, ExternalLink, Loader2, Pencil, Star, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { SetMenusApi } from "@/services/api/set-menus-api";
import { SET_MENU_BADGE_LABELS, SET_MENU_STATUS_LABELS, type SetMenu, type SetMenuAction } from "@/types/set-menu-types";
import { ACTION_LABELS, actionsFor, daysLabel, hoursLabel, missingText, nairaFromKobo, STATUS_STYLES } from "./set-menu-utils";

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });

/** View Details: everything about one set menu, with Edit and the status actions */
export function SetMenuDetails({
  menuId,
  onClose,
  onEdit,
  onAction,
}: {
  menuId: string | null;
  onClose: () => void;
  onEdit: (id: string) => void;
  onAction: (menu: SetMenu, action: SetMenuAction) => Promise<void>;
}) {
  const { data: menu, isLoading } = SetMenusApi.useSetMenu(menuId);

  return (
    <Sheet open={menuId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full max-w-[520px] flex-col gap-0 p-0 sm:max-w-full">
        <SheetHeader className="border-b border-gray-100 px-6 py-5 text-left">
          <SheetTitle>{menu?.name ?? "Set Menu"}</SheetTitle>
          <SheetDescription>Set menu details</SheetDescription>
        </SheetHeader>
        {isLoading || !menu ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              <div className="h-44 overflow-hidden rounded-xl bg-gray-100">
                {menu.cover_image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={menu.cover_image_url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-gray-300">
                    <ChefHat className="h-10 w-10" />
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", STATUS_STYLES[menu.status])}>{SET_MENU_STATUS_LABELS[menu.status]}</span>
                {menu.badge && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-600">
                    <Star className="h-3 w-3 fill-current" /> {SET_MENU_BADGE_LABELS[menu.badge]}
                  </span>
                )}
              </div>

              {menu.status === "DRAFT" && menu.missing.length > 0 && (
                <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>To publish, add the {missingText(menu.missing)}.</span>
                </div>
              )}

              {menu.short_description && <p className="text-sm leading-relaxed text-gray-700">{menu.short_description}</p>}

              <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
                <Item label="Price per person" value={nairaFromKobo(menu.price_per_person_kobo)} />
                <Item label="Courses" value={menu.courses ? `${menu.courses} ${menu.courses === 1 ? "course" : "courses"}` : "—"} />
                <Item label="Experience tag" value={menu.experience_tag || "—"} />
                <Item label="Bookings" value={String(menu.bookings_count ?? 0)} icon={Ticket} />
                <Item label="Available days" value={daysLabel(menu.available_days)} icon={CalendarDays} />
                <Item label="Operating hours" value={hoursLabel(menu)} icon={Clock} />
                {menu.available_from && <Item label="Starts on" value={dateLabel(menu.available_from)} />}
                {menu.available_until && <Item label="Ends on" value={dateLabel(menu.available_until)} />}
              </dl>

              <div>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">Menu</p>
                {menu.menu_source === "LINK" && menu.menu_link ? (
                  <a href={menu.menu_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:underline">
                    {menu.menu_link} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : menu.menu_source === "FILE" && menu.menu_file_url ? (
                  <a href={menu.menu_file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-orange-600 hover:underline">
                    {menu.menu_file_type === "PDF" ? "Open the PDF menu" : "Open the menu image"} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <p className="text-sm text-gray-500">No menu added</p>
                )}
              </div>

              {(menu.course_items?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Courses & dishes</p>
                  {menu.course_items!.map((c, i) => (
                    <div key={i} className="rounded-lg bg-gray-50 p-3">
                      <p className="text-sm font-semibold text-gray-900">{c.course_name}</p>
                      <ul className="mt-1.5 space-y-1">
                        {c.dishes.map((d, j) => (
                          <li key={j} className="text-sm text-gray-700">
                            {d.name}
                            {d.description && <span className="block text-xs text-gray-500">{d.description}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 border-t border-gray-100 px-6 py-4">
              {actionsFor(menu.status).map((a) => (
                <Button key={a} variant="outline" className={cn(a === "ARCHIVE" && "text-red-600 hover:text-red-700")} onClick={() => onAction(menu, a).then(onClose)}>
                  {ACTION_LABELS[a]}
                </Button>
              ))}
              {menu.status !== "ARCHIVED" && (
                <Button className="ml-auto gap-2 bg-orange-600 text-white hover:bg-orange-700" onClick={() => onEdit(menu.id)}>
                  <Pencil className="h-4 w-4" /> Edit Set Menu
                </Button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Item({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Clock }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-gray-900">
        {Icon && <Icon className="h-3.5 w-3.5 text-gray-400" />}
        {value}
      </dd>
    </div>
  );
}
