"use client";

import Link from "next/link";
import { ArrowRight, Gift, Loader2 } from "lucide-react";
import { ExperienceRewardsApi, receiptError } from "@/services/api/experience-rewards-api";

/**
 * Buffet businesses have no operations dashboard yet; this points staff to Experience Rewards (FE-56)
 * instead of the "Account Access Issue" message.
 */
export function BuffetDashboardCard() {
  const { data, isLoading, isError, error } = ExperienceRewardsApi.useReceiptRequests();
  const waiting = data?.meta.total ?? data?.data.length ?? 0;
  const forbidden = isError && receiptError(error).forbidden;

  return (
    <div className="flex max-w-2xl flex-wrap items-center gap-4 rounded-2xl border border-orange-100 bg-orange-50/60 p-5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white">
        <Gift className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-gray-900">Experience Rewards</p>
        <p className="text-sm text-gray-600">
          {isLoading ? (
            <Loader2 className="inline h-4 w-4 animate-spin text-gray-400" />
          ) : forbidden ? (
            "Your role can't upload receipts. Ask the business owner for the Order/Kitchen Manager or Operational Manager role."
          ) : isError ? (
            "Upload the customer's dining receipt for their experience reward."
          ) : waiting ? (
            <>
              <b className="text-orange-700">{waiting}</b> customer{waiting === 1 ? " is" : "s are"} waiting for a receipt upload.
            </>
          ) : (
            "No receipts waiting to be uploaded."
          )}
        </p>
      </div>
      {!forbidden && (
        <Link
          href="/experience-rewards"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
        >
          {waiting ? "Upload receipts" : "Open"} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
