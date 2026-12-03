"use client";

import Link from "next/link";
import { Clock, Gift, Loader2, ReceiptText, ShieldAlert, Utensils } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { ExperienceRewardsApi, receiptError } from "@/services/api/experience-rewards-api";
import { customerName, timeAgo, VideoThumb } from "./receipt-utils";

/**
 * Experience Rewards for waiters (Figma "Experience Reward", FE-56): customers whose reward is waiting for
 * the dining receipt. Only "Pending Upload" exists in the API; Verified / All need a backend list (FE-56).
 */
export function ReceiptRequestsList() {
  const business = useAuthStore((s) => s.business);
  const { data, isLoading, isError, error, refetch, isFetching } = ExperienceRewardsApi.useReceiptRequests();
  const requests = data?.data ?? [];
  const total = data?.meta.total ?? requests.length;
  const problem = isError ? receiptError(error) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-orange-50 text-orange-600">
          {business?.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={business.image_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <Utensils className="h-5 w-5" />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold text-gray-900">{business?.business_name ?? "Experience Rewards"}</h1>
          <p className="text-sm text-gray-500">Experience Rewards · upload the customer&apos;s dining receipt</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="rounded-full bg-orange-600 px-3 py-1 text-xs font-medium text-white">Pending Upload ({total})</span>
        {isFetching && !isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16 text-gray-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : problem?.forbidden ? (
        <div className="flex flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 px-6 py-10 text-center">
          <ShieldAlert className="h-8 w-8 text-amber-600" />
          <p className="mt-3 font-medium text-gray-900">Your role can&apos;t upload receipts</p>
          <p className="mt-1 max-w-sm text-sm text-gray-600">
            Ask the business owner to give you the Order/Kitchen Manager or Operational Manager role.
          </p>
        </div>
      ) : problem ? (
        <div className="rounded-2xl border border-gray-200 bg-white py-12 text-center text-sm text-gray-500">
          Couldn&apos;t load the rewards waiting for a receipt.{" "}
          <button type="button" onClick={() => refetch()} className="font-medium text-orange-600 hover:underline">
            Try again
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
          <ReceiptText className="h-9 w-9 text-orange-500" />
          <p className="mt-3 font-medium text-gray-900">No receipts to upload</p>
          <p className="mt-1 max-w-sm text-sm text-gray-500">
            When a customer shares their experience and asks you to add the receipt, they&apos;ll show up here.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => {
            const ago = timeAgo(r.created_at);
            return (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
                <VideoThumb request={r} className="h-16 w-16" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-gray-900">{customerName(r)}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {r.table_number ? (
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 font-medium text-orange-600">Table {r.table_number}</span>
                    ) : null}
                    <span className="flex items-center gap-1 text-gray-500">
                      <Gift className="h-3 w-3" /> {r.display_code}
                    </span>
                  </p>
                  {ago && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
                      <Clock className="h-3 w-3" /> {ago}
                    </p>
                  )}
                </div>
                <Link
                  href={`/experience-rewards/${r.id}/receipt`}
                  className="shrink-0 rounded-full bg-orange-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-orange-700"
                >
                  Upload Receipt
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
