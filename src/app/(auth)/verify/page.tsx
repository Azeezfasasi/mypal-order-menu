"use client";

import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { OtpInputGroup } from "@/components/ui/otp-input";
import { useOtpSession } from "@/hooks/useVerificationSession";
import { processBusinessAuth } from "@/lib/auth-flow-utils";
import { BusinessAuthApi } from "@/services/api/auth-api";
import { useAuthStore } from "@/stores/auth-store";

/** Seconds before the code can be sent again. The API allows one code per minute per email (BE-30). */
const RESEND_AFTER_SECONDS = 60;

export default function VerifyForm() {
  const router = useRouter();
  const [otp, setOtp] = useState<string[]>(Array(4).fill(""));
  const [timeLeft, setTimeLeft] = useState(RESEND_AFTER_SECONDS);
  const [isLoading, setIsLoading] = useState(false);

  // Get data from auth store
  const business = useAuthStore((state) => state.business);
  const actions = useAuthStore((state) => state.actions);

  // Session validation using the new hook
  const { isInitialized, isValid, isLoading: sessionLoading } = useOtpSession();

  // Email from the store
  const email = business?.email || "";

  const { useVerifyOtp, useResendOtp } = BusinessAuthApi;

  const { mutate: verifyOtpMutation } = useVerifyOtp();
  const { mutate: resendOtpMutation, isPending: resending } = useResendOtp();

  // Timer effect
  useEffect(() => {
    // Keeps ticking at 0 so the countdown restarts when Resend sets it back
    const timer = setInterval(() => {
      setTimeLeft((prevTime) => Math.max(prevTime - 1, 0));
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const resendOtp = useCallback(() => {
    // Reset OTP fields
    setOtp(Array(4).fill(""));

    // Reset timer
    setTimeLeft(RESEND_AFTER_SECONDS);

    // Call resend OTP mutation
    if (email) {
      resendOtpMutation(email, {
        onSuccess: () => {
          toast.success("New code sent", {
            description: `Check ${email}, including the spam or junk folder.`,
          });
        },
        onError: (error) => {
          // Too soon for another code (429): wait out the countdown again. Anything else: try again now.
          setTimeLeft(error.response?.status === 429 ? RESEND_AFTER_SECONDS : 0);
          toast.error("We couldn't send a new code", {
            description:
              error.response?.data?.message || "Please try again in a moment.",
          });
        },
      });
    }
  }, [email, resendOtpMutation]);

  const verifyOtp = useCallback(() => {
    const otpValue = otp.join("");

    // Check if OTP is complete
    if (otpValue.length !== 4) {
      toast.error("Incomplete OTP", {
        description: "Please enter the complete 4-digit OTP",
      });
      return;
    }

    setIsLoading(true);

    // Get user_id from business object
    const userId = business?.id || "";

    // Verify OTP with API
    verifyOtpMutation(
      {
        user_id: userId,
        code: otpValue,
      },
      {
        onSuccess: (data) => {
          // After OTP verification, determine where to redirect based on business state
          const token = data.data?.access_token;
          const business = data.data?.business;

          // Validate token is present and properly formatted
          if (!token || typeof token !== "string" || token.trim().length === 0) {
            toast.error("Invalid response from server", {
              description: "No authentication token received. Please try again.",
            });
            console.error("Invalid token from OTP verification:", {
              hasToken: !!token,
              tokenType: typeof token,
              tokenLength: token?.length || 0,
            });
            setIsLoading(false);
            return;
          }

          if (!business || typeof business !== "object") {
            toast.error("Invalid response from server", {
              description: "No business data received. Please try again.",
            });
            console.error("Invalid business data from OTP verification:", {
              hasBusiness: !!business,
              businessType: typeof business,
            });
            setIsLoading(false);
            return;
          }

          const authFlow = processBusinessAuth(business, token);

          // Set session with the appropriate token type
          // Token is automatically prefixed with "Bearer " if needed by the interceptor
          actions.setSession(token, authFlow.tokenType, business);

          // Set flag for successful verification
          sessionStorage.setItem("justVerified", "true");

          // Show success message with next step context
          toast.success("Account verified", {
            description:
              "Your account has been verified successfully. Redirecting to next step...",
          });

          console.log("Verify OTP successful, redirecting to:", authFlow.redirectPath);
          // Navigate to the appropriate next step
          // router.push(authFlow.redirectPath);
          router.push('/delegate');
        },
        onError: (error) => {
          // After 5 wrong codes the API drops the code (429); clear the boxes for the new one
          if (error.response?.status === 429) setOtp(Array(4).fill(""));
          toast.error("Verification failed", {
            description: error.response?.data?.message || "Please try again",
          });
          setIsLoading(false);
        },
        onSettled: () => {
          setIsLoading(false);
        },
      },
    );
  }, [otp, business, verifyOtpMutation, actions, router]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Show loading state while session is initializing
  if (!isInitialized || sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  // If session is invalid, the hook will handle redirects
  if (!isValid) {
    return null;
  }

  // If no email, show a more helpful message instead of blank page
  if (!email) {
    return (
      <div className="space-y-6 w-full px-4 sm:px-6 md:px-8 max-w-lg mx-auto">
        <div>
          <h2 className="text-2xl font-bold">Account Verification</h2>
          <p className="text-sm text-gray-600">MyPal business Admin Panel</p>
        </div>
        <Alert variant="destructive" className="bg-red-50 border-red-100">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p>Your verification session has expired.</p>
              <p className="font-medium">
                Sign in again and we&apos;ll email you a new code.
              </p>
            </div>
          </AlertDescription>
        </Alert>
        {/* Businesses register in business-admin, so the Operations app only offers sign-in */}
        <Button
          onClick={() => router.push("/login")}
          className="w-full bg-primary hover:bg-primary/90"
        >
          Go to Login
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full px-4 sm:px-6 md:px-8 max-w-lg mx-auto">
      <div>
        <h2 className="text-2xl font-bold">Kindly verify your account</h2>
        <p className="text-sm text-gray-600">MyPal business Admin Panel</p>
        <div className="mt-2 text-sm text-gray-700">
          <p>An OTP code has been sent to the email you provided,</p>
          <p className="font-semibold">{email}</p>
          <p>Enter the 4-digit OTP below to verify your account</p>
        </div>
      </div>

      <div className="space-y-4">
        <OtpInputGroup value={otp} onChange={setOtp} length={4} />

        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-600">Didn&apos;t get the code?</span>
          <button
            type="button"
            onClick={resendOtp}
            disabled={timeLeft > 0 || resending}
            className="flex items-center text-primary disabled:text-gray-400"
          >
            {resending
              ? "Sending..."
              : timeLeft > 0
                ? `Resend code in ${formatTime(timeLeft)}`
                : "Resend code"}
          </button>
        </div>

        <Alert variant="destructive" className="bg-red-50 border-red-100">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-sm">
            If you haven’t received the email in your inbox, check your spam or
            junk folder.
          </AlertDescription>
        </Alert>

        <Button
          onClick={verifyOtp}
          className="w-full bg-primary hover:bg-primary/90"
          disabled={isLoading}
        >
          {isLoading ? "Verifying..." : "Verify account"}
        </Button>

        <div className="text-center text-xs  text-gray-500">
          <span>MyPal </span>
          <Link href="#" className="text-gray-700 hover:underline">
            Privacy Policy
          </Link>
          <span> | </span>
          <Link href="#" className="text-gray-700 hover:underline">
            Terms of use
          </Link>
        </div>
      </div>
    </div>
  );
}
