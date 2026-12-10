"use client";

import { useState } from "react";
import {
  Archive,
  CalendarClock,
  CalendarDays,
  ChefHat,
  Clock,
  Eye,
  FileText,
  ImageIcon,
  Link2,
  Loader2,
  MoreHorizontal,
  NotebookPen,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Star,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import Header from "@/components/menu/Header";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebounce } from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { setMenuError, SetMenusApi } from "@/services/api/set-menus-api";
import {
  SET_MENU_BADGE_LABELS,
  SET_MENU_DAYS,
  SET_MENU_STATUS_LABELS,
  type SetMenu,
  type SetMenuAction,
  type SetMenuBadge,
  type SetMenuDay,
  type SetMenuStatus,
} from "@/types/set-menu-types";
import { SetMenuDetails } from "./SetMenuDetails";
import { SetMenuForm } from "./SetMenuForm";
import { ACTION_LABELS, actionsFor, DAY_LONG, daysLabel, hoursLabel, nairaFromKobo, sourceLabel, STATUS_STYLES } from "./set-menu-utils";

const PAGE_SIZE = 10;
const ALL = "all";

const TABS: { id: "all" | Exclude<Lowercase<SetMenuStatus>, "paused">; label: string; status?: SetMenuStatus }[] = [
  { id: "all", label: "All Menus" },
  { id: "active", label: "Active", status: "ACTIVE" },
  { id: "draft", label: "Draft", status: "DRAFT" },
  { id: "scheduled", label: "Scheduled", status: "SCHEDULED" },
  { id: "archived", label: "Archived", status: "ARCHIVED" },
];

const ACTION_ICONS: Record<SetMenuAction, typeof Pause> = { PAUSE: Pause, RESUME: Play, ARCHIVE: Archive, RESTORE: RotateCcw };
const ACTION_DONE: Record<SetMenuAction, string> = { PAUSE: "paused", RESUME: "resumed", ARCHIVE: "archived", RESTORE: "restored" };

/** Fine dining Set Menus (FE-48 design "Set Menu"; API BE-76) */
export function SetMenusPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [search, setSearch] = useState("");
  const [badge, setBadge] = useState<SetMenuBadge | typeof ALL>(ALL);
  const [status, setStatus] = useState<SetMenuStatus | typeof ALL>(ALL);
  const [day, setDay] = useState<SetMenuDay | typeof ALL>(ALL);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ id: string | null } | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const debounced = useDebounce(search.trim(), 400);

  const tabStatus = TABS.find((t) => t.id === tab)?.status;
  const { data: stats } = SetMenusApi.useStats();
  const { data, isLoading, isFetching, isError, refetch } = SetMenusApi.useSetMenus({
    page,
    limit: PAGE_SIZE,
    // The tab wins; the status filter narrows "All Menus" (e.g. to Paused)
    status: tabStatus ?? (status === ALL ? undefined : status),
    search: debounced || undefined,
    badge: badge === ALL ? undefined : badge,
    day: day === ALL ? undefined : day,
  });
  const act = SetMenusApi.useSetMenuAction();

  const items = data?.items ?? [];
  const meta = data?.meta;
  const filtered = Boolean(debounced) || badge !== ALL || day !== ALL || (tab === "all" && status !== ALL);

  const runAction = async (menu: SetMenu, action: SetMenuAction) => {
    try {
      await act.mutateAsync({ id: menu.id, action });
      toast.success(`${menu.name} ${ACTION_DONE[action]}`);
    } catch (error) {
      toast.error(setMenuError(error).message);
    }
  };

  const resetPage = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(1);
  };

  return (
    <div className="min-h-screen">
      <Header
        showActions={false}
        actions={
          <Button onClick={() => setEditing({ id: null })} className="gap-2 bg-orange-600 text-white hover:bg-orange-700">
            <Plus className="h-4 w-4" /> Create Set Menu
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-4 gap-4 lg:grid-cols-2 sm:grid-cols-1">
        <StatCard icon={UtensilsCrossed} value={stats?.counts_by_status.active} label="Active Menus" />
        <StatCard icon={NotebookPen} value={stats?.counts_by_status.draft} label="Draft" />
        <StatCard icon={CalendarClock} value={stats?.counts_by_status.scheduled} label="Scheduled" />
        <StatCard icon={TrendingUp} value={stats?.total_bookings} label="Total Bookings" />
      </div>

      <nav className="mb-5 flex overflow-x-auto border-b border-gray-200" role="tablist" style={{ scrollbarWidth: "none" }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setTab(t.id);
              setPage(1);
            }}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-4 pb-2.5 pt-1 text-[15px] font-medium transition-colors",
              tab === t.id ? "border-orange-600 text-orange-600" : "border-transparent text-gray-500 hover:text-gray-800"
            )}
          >
            {t.label} ({stats?.tabs[t.id] ?? 0})
          </button>
        ))}
      </nav>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-80 md:w-full">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search set menus..."
            aria-label="Search set menus"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={badge} onValueChange={resetPage((v: string) => setBadge(v as SetMenuBadge | typeof ALL))}>
            <SelectTrigger className="w-48" aria-label="Badge filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Categories</SelectItem>
              {(Object.keys(SET_MENU_BADGE_LABELS) as SetMenuBadge[]).map((b) => (
                <SelectItem key={b} value={b}>
                  {SET_MENU_BADGE_LABELS[b]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={tabStatus ?? status} onValueChange={resetPage((v: string) => setStatus(v as SetMenuStatus | typeof ALL))} disabled={tab !== "all"}>
            <SelectTrigger className="w-36" aria-label="Status filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Status</SelectItem>
              {(Object.keys(SET_MENU_STATUS_LABELS) as SetMenuStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {SET_MENU_STATUS_LABELS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={day} onValueChange={resetPage((v: string) => setDay(v as SetMenuDay | typeof ALL))}>
            <SelectTrigger className="w-36" aria-label="Day filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All Days</SelectItem>
              {SET_MENU_DAYS.map((d) => (
                <SelectItem key={d} value={d}>
                  {DAY_LONG[d]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-gray-200 py-12 text-center">
          <p className="text-sm text-gray-600">Couldn&apos;t load your set menus.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 py-14 text-center">
          <ChefHat className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-3 font-medium text-gray-900">{filtered || tab !== "all" ? "No set menus match" : "No set menus yet"}</p>
          <p className="mt-1 text-sm text-gray-500">
            {filtered || tab !== "all" ? "Try another tab or clear the filters." : "Create a curated, fixed-price dining experience for your customers."}
          </p>
          {!filtered && tab === "all" && (
            <Button onClick={() => setEditing({ id: null })} className="mt-4 gap-2 bg-orange-600 text-white hover:bg-orange-700">
              <Plus className="h-4 w-4" /> Create Set Menu
            </Button>
          )}
        </div>
      ) : (
        <div className={cn("space-y-4", isFetching && "opacity-70")}>
          {items.map((m) => (
            <SetMenuCard key={m.id} menu={m} onView={() => setViewing(m.id)} onEdit={() => setEditing({ id: m.id })} onAction={(a) => runAction(m, a)} />
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm text-gray-600">
          <span>
            Page {meta.page} of {meta.totalPages} · {meta.total} set menus
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={!meta.hasPrevious} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={!meta.hasNext} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      <SetMenuForm open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} menuId={editing?.id ?? null} />
      <SetMenuDetails
        menuId={viewing}
        onClose={() => setViewing(null)}
        onEdit={(id) => {
          setViewing(null);
          setEditing({ id });
        }}
        onAction={runAction}
      />
    </div>
  );
}

function StatCard({ icon: Icon, value, label }: { icon: typeof Star; value?: number; label: string }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white px-5 py-4">
      <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
        <Icon className="h-5 w-5" />
      </span>
      <div>
        <p className="text-2xl font-semibold text-gray-900">{value ?? "–"}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  );
}

export function SourceIcon({ menu }: { menu: SetMenu }) {
  const Icon = menu.menu_source === "LINK" ? Link2 : menu.menu_file_type === "PDF" ? FileText : ImageIcon;
  return <Icon className="h-3.5 w-3.5" />;
}

function SetMenuCard({ menu, onView, onEdit, onAction }: { menu: SetMenu; onView: () => void; onEdit: () => void; onAction: (a: SetMenuAction) => void }) {
  return (
    <div className="flex items-center gap-5 rounded-xl border border-gray-200 bg-white p-4 md:flex-wrap">
      <button type="button" onClick={onView} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100" aria-label={`View ${menu.name}`}>
        {menu.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={menu.cover_image_url} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-gray-300">
            <ChefHat className="h-7 w-7" />
          </span>
        )}
      </button>
      <div className="min-w-0 flex-1 space-y-1.5">
        <button type="button" onClick={onView} className="block text-left font-semibold text-gray-900 hover:underline">
          {menu.name}
        </button>
        {menu.badge && (
          <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-600">
            <Star className="h-3 w-3 fill-current" /> {SET_MENU_BADGE_LABELS[menu.badge]}
          </span>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" /> {daysLabel(menu.available_days)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> {hoursLabel(menu)}
          </span>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-gray-600">
          <SourceIcon menu={menu} /> {sourceLabel(menu)}
        </p>
      </div>
      <div className="text-right">
        <p className="font-semibold text-gray-900">{nairaFromKobo(menu.price_per_person_kobo)}</p>
        <p className="text-xs text-gray-500">per individual</p>
      </div>
      <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", STATUS_STYLES[menu.status])}>{SET_MENU_STATUS_LABELS[menu.status]}</span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Actions for ${menu.name}`} className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onView}>
            <Eye className="mr-2 h-4 w-4" /> View Details
          </DropdownMenuItem>
          {menu.status !== "ARCHIVED" && (
            <DropdownMenuItem onClick={onEdit}>
              <Pencil className="mr-2 h-4 w-4" /> Edit Set Menu
            </DropdownMenuItem>
          )}
          {actionsFor(menu.status).map((a) => {
            const Icon = ACTION_ICONS[a];
            return (
              <DropdownMenuItem key={a} onClick={() => onAction(a)} className={cn(a === "ARCHIVE" && "text-red-600 focus:text-red-600")}>
                <Icon className="mr-2 h-4 w-4" /> {ACTION_LABELS[a]}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
