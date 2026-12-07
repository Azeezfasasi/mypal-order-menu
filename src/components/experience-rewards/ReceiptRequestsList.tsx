"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, Gift, Loader2, ReceiptText, ShieldAlert, Users, Utensils } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { ExperienceRewardsApi, receiptError } from "@/services/api/experience-rewards-api";
import type { ReceiptRequestStatus } from "@/types/experience-reward-types";
import { customerName, timeAgo, VideoThumb } from "./receipt-utils";

const TABS: { status: ReceiptRequestStatus; label: string }[] = [
  { status: "PENDING", label: "Pending Upload" },
  { status: "VERIFIED", label: "Verified" },
  { status: "ALL", label: "All" },
];

const EMPTY: Record<ReceiptRequestStatus, { title: string; body: string }> = {
  PENDING: {
    title: "No receipts to upload",
    body: "When a customer shares their experience and asks you to add the receipt, they'll show up here.",
  },
  VERIFIED: { title: "No receipts uploaded yet", body: "Rewards whose receipt has been uploaded show up here." },
  ALL: { title: "No experience rewards yet", body: "Rewards customers share with you show up here." },
};

/**
 * Experience Rewards for waiters (Figma "Experience Reward", FE-56, FE-64): Pending Upload lists customers whose
 * reward is waiting for the dining receipt, Verified the ones whose receipt was uploaded, All both.
 */
export function ReceiptRequestsList() {
  const business = useAuthStore((s) => s.business);
  const [tab, setTab] = useState<ReceiptRequestStatus>("PENDING");
  const { data, isLoading, isError, error, refetch, isFetching } = ExperienceRewardsApi.useReceiptRequests(1, 20, tab);
  // Tab counts, as in the design ("Pending Upload (3)", "Verified (24)"); All has none
  const pendingCount = ExperienceRewardsApi.useReceiptRequests(1, 1, "PENDING").data?.meta.total;
  const verifiedCount = ExperienceRewardsApi.useReceiptRequests(1, 1, "VERIFIED").data?.meta.total;
  const counts: Partial<Record<ReceiptRequestStatus, number | undefined>> = { PENDING: pendingCount, VERIFIED: verifiedCount };
  const requests = data?.data ?? [];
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

      <div role="tablist" aria-label="Receipt status" className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => {
          const active = tab === t.status;
          const count = counts[t.status];
          return (
            <button
              key={t.status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.status)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                active
                  ? "border-orange-600 bg-orange-600 text-white"
                  : "border-gray-300 bg-white text-gray-700 hover:border-orange-300 hover:text-orange-600"
              )}
            >
              {t.label}
              {count !== undefined && ` (${count})`}
            </button>
          );
        })}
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
          Couldn&apos;t load the experience rewards.{" "}
          <button type="button" onClick={() => refetch()} className="font-medium text-orange-600 hover:underline">
            Try again
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
          <ReceiptText className="h-9 w-9 text-orange-500" />
          <p className="mt-3 font-medium text-gray-900">{EMPTY[tab].title}</p>
          <p className="mt-1 max-w-sm text-sm text-gray-500">{EMPTY[tab].body}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => {
            const ago = timeAgo(r.created_at);
            const uploaded = Boolean(r.receipt_url);
            return (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
                <VideoThumb request={r} className="h-16 w-16" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-gray-900">{customerName(r)}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {r.table_number ? (
                      <span className="rounded bg-orange-50 px-1.5 py-0.5 font-medium text-orange-600">Table {r.table_number}</span>
                    ) : null}
                    {r.guests ? (
                      <span className="flex items-center gap-1 rounded bg-gray-100 px-1.5 py-0.5 text-gray-600">
                        <Users className="h-3 w-3" /> {r.guests} {r.guests === 1 ? "Guest" : "Guests"}
                      </span>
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
                {uploaded ? (
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Receipt uploaded
                    </span>
                    <a
                      href={r.receipt_url ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-orange-600 hover:underline"
                    >
                      View receipt
                    </a>
                  </div>
                ) : (
                  <Link
                    href={`/experience-rewards/${r.id}/receipt`}
                    className="shrink-0 rounded-full bg-orange-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-orange-700"
                  >
                    Upload Receipt
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
