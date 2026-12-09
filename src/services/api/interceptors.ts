"use client";

import { apiClient } from "@/services/api/api-client";
import { ENDPOINTS } from "@/services/api/endpoints";
import { getAuthActions, useAuthStore } from "@/stores/auth-store";
import { getActiveBranchId } from "@/stores/branch-context-store";
import type {
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from "axios";

// One token check shared by every 401 that arrives while it runs. Resolves to
// true when the session should be cleared. Concurrent 401s (e.g. a dashboard
// firing several requests after a business switch) must wait for this answer
// instead of logging the user out before the server has said the token is bad.
let pendingTokenCheck: Promise<boolean> | null = null;

const checkTokenShouldClear = (): Promise<boolean> => {
  if (pendingTokenCheck) return pendingTokenCheck;
  pendingTokenCheck = apiClient
    .get(ENDPOINTS.BUSINESS_AUTH.VERIFY_TOKEN)
    .then((verifyResp) => {
      const serverValid = verifyResp?.data?.data?.isValid;
      return typeof serverValid === "boolean" ? serverValid === false : false;
    })
    .catch((verifyError: unknown) => {
      const verifyStatus = (verifyError as AxiosError | undefined)?.response
        ?.status;
      if (verifyStatus === 401) return true;
      console.warn(
        "Token verify call failed (non-401), skipping immediate logout:",
        verifyError,
      );
      return false;
    })
    .finally(() => {
      pendingTokenCheck = null;
    });
  return pendingTokenCheck;
};

// FE-63: routes the API scopes by branch. The chosen branch goes with them as X-Branch-Id (as in
// business-admin); "All branches" sends none. For members who can't switch, the API uses their own branch.
const branchAwareRoute =
  /\/(?:payouts\/bank-accounts|business\/(?:orders?|transactions|reservations?|blackoutdays?|menus)|payments\/business|inventory\/tables|club-reservations|buffet-reservations|create-blackout|dashboard\/offerings-(?:inventory|reservations))(?:\/|\?|$)/;

export const requestInterceptor = async (
  config: InternalAxiosRequestConfig,
): Promise<InternalAxiosRequestConfig> => {
  try {
    if (!navigator.onLine) {
      return Promise.reject(new Error("No internet connection"));
    }

    // CRITICAL: If this is a FormData request, remove the default Content-Type header
    // Let axios auto-set it with the correct boundary
    if (config.data instanceof FormData) {
      console.log("🚀 [INTERCEPTOR] FormData detected - removing Content-Type header to let axios set it with boundary");
      delete config.headers["Content-Type"];
    }

    // Add API Key header for backend authentication
    const apiKey = process.env.NEXT_PUBLIC_API_KEY;
    if (apiKey) {
      config.headers["X-API-Key"] = apiKey;
    }

    const activeBranchId = getActiveBranchId();
    if (activeBranchId && config.url && branchAwareRoute.test(config.url)) {
      config.headers["X-Branch-Id"] = activeBranchId;
    } else {
      delete config.headers["X-Branch-Id"];
    }

    // Get token directly from the store
    // Allow callers to opt-out of automatic auth header injection
    const skipAuthHeader =
      config.headers &&
      (config.headers["X-Skip-Auth"] === "1" ||
        config.headers["X-Skip-Auth"] === true);

    if (!skipAuthHeader) {
      const token = useAuthStore.getState().token;
      const tokenType = useAuthStore.getState().tokenType;
      // console.log("🔐 [INTERCEPTOR] Token from store:", token ? "EXISTS" : "NULL/UNDEFINED");
      // console.log("🔐 [INTERCEPTOR] Auth store state:", {
      //   token: token ? "***SET***" : "NOT_SET",
      //   tokenType: tokenType || "NOT_SET",
      //   business: useAuthStore.getState().business?.email || "NO_BUSINESS",
      //   url: config.url
      // });
      
      if (token) {
        // Ensure token is properly formatted (should start with Bearer or be a raw JWT)
        const authValue = token.startsWith("Bearer ") ? token : `Bearer ${token}`;
        config.headers.Authorization = authValue;
        // console.log("🔐 [INTERCEPTOR] Authorization header set");
      } else {
        console.warn("🔐 [INTERCEPTOR] No token available for this request");
      }
    } else {
      // Remove the skip header before sending
      try {
        if (config.headers && config.headers["X-Skip-Auth"])
          delete config.headers["X-Skip-Auth"];
      } catch {}
    }

    return config;
  } catch (error) {
    console.error("Error accessing auth store:", error);
    return config;
  }
};

export const responseSuccessInterceptor = (
  response: AxiosResponse,
): AxiosResponse => {
  return response;
};

export const responseErrorInterceptor = async (
  error: AxiosError,
  router?: { push: (path: string) => void },
): Promise<never> => {
  // Skip interceptor for all auth-related endpoints
  const isAuthRequest = error.config?.url?.includes("/auth/");
  const isVerifyRequest =
    error.config?.url === ENDPOINTS.BUSINESS_AUTH.VERIFY_TOKEN ||
    (typeof error.config?.url === "string" &&
      error.config.url.includes("verifyToken"));

  if (error.response?.status === 401 && !isAuthRequest) {
    try {
      // A 401 on the verify call itself is authoritative. Any other 401 waits
      // for the shared token check, so a valid token is never logged out.
      const shouldClear = isVerifyRequest
        ? true
        : await checkTokenShouldClear();

      if (shouldClear) {
        // Clear the session and redirect to login
        const { clearSession } = getAuthActions();
        clearSession();
        if (router) {
          router.push("/login");
        } else {
          window.location.href = "/login";
        }
      } else {
        console.warn(
          "401 received but token appears valid on server — session retained",
        );
      }
    } catch (storageError) {
      console.error("Error clearing auth store:", storageError);
    }
  }

  return Promise.reject(error);
};
