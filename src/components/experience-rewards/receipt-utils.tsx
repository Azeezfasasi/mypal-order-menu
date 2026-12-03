"use client";

import { Play, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReceiptRequest } from "@/types/experience-reward-types";

/** "Emmanuel L." */
export const customerName = (r: ReceiptRequest) => {
  const first = r.customer?.firstname?.trim();
  const last = r.customer?.lastname?.trim();
  if (!first && !last) return "Customer";
  return [first, last ? `${last[0].toUpperCase()}.` : ""].filter(Boolean).join(" ");
};

/** "5 min ago" from created_at, when the API sends it */
export const timeAgo = (iso?: string) => {
  if (!iso) return null;
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (Number.isNaN(minutes)) return null;
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
};

/** The customer's experience video as a still with a play badge; opens the video in a new tab */
export function VideoThumb({ request, className }: { request: ReceiptRequest; className?: string }) {
  const video = request.media?.find((m) => m.type === "video") ?? request.media?.[0];
  const body = video ? (
    video.thumbnail_url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={video.thumbnail_url} alt="" className="h-full w-full object-cover" />
    ) : (
      <video src={`${video.url}#t=0.5`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
    )
  ) : (
    <span className="flex h-full w-full items-center justify-center text-gray-300">
      <UserRound className="h-6 w-6" />
    </span>
  );
  const inner = (
    <>
      {body}
      {video && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white">
            <Play className="h-3.5 w-3.5 fill-white" />
          </span>
        </span>
      )}
    </>
  );
  const box = cn("relative block shrink-0 overflow-hidden rounded-lg bg-gray-100", className);
  return video ? (
    <a href={video.url} target="_blank" rel="noreferrer" aria-label={`Watch ${customerName(request)}'s experience video`} className={box}>
      {inner}
    </a>
  ) : (
    <span className={box}>{inner}</span>
  );
}
