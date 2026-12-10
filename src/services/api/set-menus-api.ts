// Fine dining Set Menus (FE-48; API BE-76). The X-Branch-Id header is added by the request interceptor.

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSafeMutation } from "@/hooks/useEnhancedMutation";
import type { IBusinessErrorResponse, IBusinessSuccessResponse } from "@/types/api";
import type {
  SetMenu,
  SetMenuAction,
  SetMenuPayload,
  SetMenusPage,
  SetMenusParams,
  SetMenuStats,
  SetMenuUpload,
} from "@/types/set-menu-types";
import { SET_MENU_QUERY_KEYS as KEYS } from "../query-keys";
import { apiClient, safeApiCall } from "./api-client";
import { ENDPOINTS } from "./endpoints";

const E = ENDPOINTS.SET_MENUS;
type Res<T> = IBusinessSuccessResponse<T> | IBusinessErrorResponse;

const clean = (params: object) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/** Older rows can come back without these lists */
const normalize = (m: SetMenu): SetMenu => ({ ...m, available_days: m.available_days ?? [], missing: m.missing ?? [] });

/**
 * The API's message, plus the problems it lists in `data` (400 validation errors and the 422
 * "Complete the set menu before publishing" list are arrays of sentences).
 */
export const setMenuError = (error: unknown) => {
  const e = error as { message?: string; status?: number; response?: { status?: number; data?: { message?: unknown; data?: unknown } } };
  const data = e?.response?.data?.data;
  const problems = Array.isArray(data) ? data.filter((x): x is string => typeof x === "string") : [];
  const message = e?.response?.data?.message ?? e?.message;
  return {
    status: e?.status ?? e?.response?.status,
    message: (Array.isArray(message) ? message.join(". ") : (message as string)) || "Something went wrong",
    problems,
  };
};

const useInvalidate = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: KEYS.all });
};

export const SetMenusApi = {
  useStats: () =>
    useQuery({
      queryKey: KEYS.stats(),
      queryFn: () => safeApiCall<SetMenuStats>(() => apiClient.get<Res<SetMenuStats>>(E.STATS)),
    }),

  useSetMenus: (params: SetMenusParams) =>
    useQuery({
      queryKey: KEYS.list({ ...params }),
      queryFn: async () => {
        const page = await safeApiCall<SetMenusPage>(() => apiClient.get<Res<SetMenusPage>>(E.LIST, { params: clean(params) }));
        return { ...page, items: (page?.items ?? []).map(normalize) };
      },
      placeholderData: keepPreviousData,
    }),

  useSetMenu: (id?: string | null) =>
    useQuery({
      queryKey: KEYS.one(id ?? ""),
      queryFn: async () => normalize(await safeApiCall<SetMenu>(() => apiClient.get<Res<SetMenu>>(E.ONE(id!)))),
      enabled: Boolean(id),
    }),

  /** Create (no id) or update. Errors are shown by the form. */
  useSaveSetMenu: () => {
    const invalidate = useInvalidate();
    return useSafeMutation<SetMenu, { id?: string; payload: SetMenuPayload }>({
      mutationFn: ({ id, payload }) =>
        safeApiCall<SetMenu>(() => (id ? apiClient.patch<Res<SetMenu>>(E.ONE(id), payload) : apiClient.post<Res<SetMenu>>(E.LIST, payload))),
      maxRetries: 0,
      onSuccess: () => invalidate(),
      onError: () => {},
    });
  },

  /** Pause, resume, archive or restore */
  useSetMenuAction: () => {
    const invalidate = useInvalidate();
    return useSafeMutation<SetMenu, { id: string; action: SetMenuAction }>({
      mutationFn: ({ id, action }) => safeApiCall<SetMenu>(() => apiClient.patch<Res<SetMenu>>(E.STATUS(id), { action })),
      maxRetries: 0,
      onSuccess: () => invalidate(),
      onError: () => {},
    });
  },

  /** JPG, PNG or PDF up to 10MB (multipart field `file`) */
  useUploadSetMenuFile: () =>
    useSafeMutation<SetMenuUpload, File>({
      mutationFn: (file) => {
        const form = new FormData();
        form.append("file", file);
        return safeApiCall<SetMenuUpload>(() =>
          apiClient.post<Res<SetMenuUpload>>(E.UPLOAD, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 })
        );
      },
      maxRetries: 0,
      onError: () => {},
    }),
};
