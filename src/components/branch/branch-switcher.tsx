"use client";

import { useEffect, useMemo } from "react";
import { MapPin } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBranchAccess } from "@/hooks/use-branch-access";
import { useGetAllBranches } from "@/services/api/branches-api";
import { useBranchContextStore } from "@/stores/branch-context-store";

const ALL = "__all_branches__";

interface BranchOption {
  id: string;
  name: string;
  is_main?: boolean;
}

/**
 * FE-63: the branch the Operations app shows. Super admin and Operational Manager can switch between
 * branches (or All branches); everyone else sees their assigned branch only, and can't change it.
 */
export function BranchSwitcher() {
  const access = useBranchAccess();
  const activeBranchId = useBranchContextStore((s) => s.activeBranchId);
  const setActiveBranchId = useBranchContextStore((s) => s.setActiveBranchId);
  const { data, isLoading } = useGetAllBranches();
  const branches = useMemo<BranchOption[]>(() => {
    const list = (data as { data?: BranchOption[] } | undefined)?.data;
    return Array.isArray(list) ? list : [];
  }, [data]);

  const locked = access.ready && !access.canSwitch;
  const lockedBranchId = locked ? access.branchId ?? "" : "";

  // Locked members always work in their own branch; a switcher keeps a branch only if it still exists
  useEffect(() => {
    if (!access.ready) return;
    if (locked) {
      if (activeBranchId !== lockedBranchId) setActiveBranchId(lockedBranchId);
    } else if (activeBranchId && branches.length && !branches.some((b) => b.id === activeBranchId)) {
      setActiveBranchId("");
    }
  }, [access.ready, locked, lockedBranchId, activeBranchId, branches, setActiveBranchId]);

  // One branch and nothing to choose: don't take up header space
  if (!access.ready || access.blocked || (!locked && branches.length < 2)) return null;

  const visible = locked ? branches.filter((b) => b.id === lockedBranchId) : branches;
  const value = locked ? lockedBranchId : activeBranchId || ALL;

  return (
    <Select
      value={value}
      onValueChange={(next) => !locked && setActiveBranchId(next === ALL ? "" : next)}
      disabled={locked || isLoading}
    >
      <SelectTrigger
        aria-label={locked ? "Your branch" : "Branch"}
        className="h-9 w-auto max-w-[180px] gap-1.5 rounded-full text-xs md:max-w-[104px] md:gap-1 md:px-2"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-600 md:hidden" />
        <SelectValue placeholder={isLoading ? "Loading…" : "Branch"} />
      </SelectTrigger>
      <SelectContent>
        {!locked && <SelectItem value={ALL}>All branches</SelectItem>}
        {visible.map((b) => (
          <SelectItem key={b.id} value={b.id}>
            {b.name}
            {b.is_main ? " (main)" : ""}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
