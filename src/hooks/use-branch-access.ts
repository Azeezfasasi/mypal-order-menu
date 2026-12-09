"use client";

import { useQuery } from "@tanstack/react-query";
import { apiClient, safeApiCall } from "@/services/api/api-client";
import { ENDPOINTS } from "@/services/api/endpoints";
import { useAuthStore } from "@/stores/auth-store";
import type { IBusinessErrorResponse, IBusinessSuccessResponse } from "@/types/api";

/** What GET /business/team/members/me says about branches (BE-84) */
interface MemberBranchAccess {
  branch_id?: string | null;
  can_switch_branches?: boolean;
}

export interface BranchAccess {
  /** false until we know; nothing is locked or blocked before then */
  ready: boolean;
  /** Super admin and Operational Manager (the switch.branches permission) */
  canSwitch: boolean;
  /** The member's assigned branch, if any */
  branchId: string | null;
  /** Can't switch and has no branch: there is nothing they may see */
  blocked: boolean;
}

/**
 * FE-63: only roles with the switch.branches permission (Super admin and Operational Manager by default)
 * can switch branches. Everyone else is fixed to the branch they're assigned to in Team Management,
 * and a member with no branch is blocked until the owner assigns one.
 *
 * members/me answers for every way into the app (login, password reset, switching business), so this
 * reads it rather than the login response. If the API doesn't send can_switch_branches (before BE-84),
 * a member with an assigned branch stays locked to it and everyone else can switch, as before.
 */
export function useBranchAccess(): BranchAccess {
  const token = useAuthStore((s) => s.token);
  const storedBranchId = useAuthStore(
    (s) => (s.business as { branch_id?: string | null } | null)?.branch_id ?? null,
  );

  const { data, isError, isSuccess } = useQuery({
    queryKey: ["branch-access", token],
    queryFn: () =>
      safeApiCall<MemberBranchAccess>(() =>
        apiClient.get<IBusinessSuccessResponse<MemberBranchAccess> | IBusinessErrorResponse>(
          ENDPOINTS.BUSINESS_TEAM.GET_MY_PROFILE,
        ),
      ),
    enabled: Boolean(token),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const known = isSuccess && typeof data?.can_switch_branches === "boolean";
  if (known) {
    const branchId = data?.branch_id || null;
    const canSwitch = Boolean(data?.can_switch_branches);
    return { ready: true, canSwitch, branchId, blocked: !canSwitch && !branchId };
  }

  // Older API, or members/me failed: keep the previous rule (locked only when a branch is assigned)
  const ready = isSuccess || isError;
  return { ready, canSwitch: !storedBranchId, branchId: storedBranchId, blocked: false };
}
