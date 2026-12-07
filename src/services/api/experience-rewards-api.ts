// Experience Rewards for waiters (FE-56, BE-50): list rewards waiting for a customer receipt and upload one.
// Needs the manage.orders permission (Order/Kitchen Manager, Operational Manager, or the owner).
// Uploading a receipt doesn't approve the reward; the business does that in business-admin.

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeMutation } from "@/hooks/useEnhancedMutation";
import type { IBusinessErrorResponse, IBusinessSuccessResponse } from "@/types/api";
import type { ReceiptRequestStatus, ReceiptRequestsPage, ReceiptUploadResult } from "@/types/experience-reward-types";
import { EXPERIENCE_REWARD_QUERY_KEYS as KEYS } from "../query-keys";
import { apiClient, safeApiCall } from "./api-client";
import { ENDPOINTS } from "./endpoints";

const E = ENDPOINTS.EXPERIENCE_REWARDS;
type Res<T> = IBusinessSuccessResponse<T> | IBusinessErrorResponse;

export const RECEIPT_MAX_MB = 5;
export const RECEIPT_TYPES = ["image/jpeg", "image/png", "application/pdf"];

/** The API's message, its HTTP status, and whether the account isn't allowed (403) */
export const receiptError = (error: unknown) => {
  const e = error as { message?: string; status?: number; response?: { status?: number; data?: { message?: unknown } } };
  const message = e?.response?.data?.message ?? e?.message;
  const status = e?.status ?? e?.response?.status;
  return {
    status,
    forbidden: status === 403,
    message: Array.isArray(message) ? message.join(". ") : (message as string) || "Something went wrong. Please try again.",
  };
};

export const ExperienceRewardsApi = {
  /** Rewards by receipt state, newest first: PENDING (no receipt yet), VERIFIED (uploaded) or ALL. An empty list is normal. */
  useReceiptRequests: (page = 1, limit = 20, status: ReceiptRequestStatus = "PENDING") =>
    useQuery({
      queryKey: KEYS.receiptRequests(status, page, limit),
      queryFn: async () => {
        const data = await safeApiCall<ReceiptRequestsPage>(() =>
          apiClient.get<Res<ReceiptRequestsPage>>(E.RECEIPT_REQUESTS, { params: { page, limit, status } })
        );
        return data ?? { data: [], meta: { total: 0, page, limit, totalPages: 0 } };
      },
      placeholderData: keepPreviousData,
      refetchInterval: 30_000,
      retry: (count, error) => receiptError(error).status !== 403 && count < 2,
    }),

  /** One receipt per reward; there is no replacement endpoint. Errors are shown by the page. */
  useUploadReceipt: () => {
    const queryClient = useQueryClient();
    return useSafeMutation<ReceiptUploadResult, { id: string; file: File }>({
      mutationFn: ({ id, file }) => {
        const form = new FormData();
        form.append("receipt", file);
        return safeApiCall<ReceiptUploadResult>(() =>
          apiClient.post<Res<ReceiptUploadResult>>(E.RECEIPT_UPLOAD(id), form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 })
        );
      },
      onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.all }),
      onError: () => {},
      maxRetries: 0,
    });
  },
};
