"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, Eye, FileText, ImagePlus, Loader2, ReceiptText, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { ExperienceRewardsApi, RECEIPT_MAX_MB, RECEIPT_TYPES, receiptError } from "@/services/api/experience-rewards-api";
import { customerName, VideoThumb } from "./receipt-utils";

/** Upload Receipt (Figma "Experience Reward" screen 2, FE-56). One receipt per reward; it can't be replaced afterwards. */
export function UploadReceipt({ id }: { id: string }) {
  const router = useRouter();
  const business = useAuthStore((s) => s.business);
  // There is no single-request endpoint, so read it from the pending list
  const { data, isLoading } = ExperienceRewardsApi.useReceiptRequests(1, 100);
  const request = data?.data.find((r) => r.id === id);
  const upload = ExperienceRewardsApi.useUploadReceipt();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const pick = (chosen?: File) => {
    if (camera.current) camera.current.value = "";
    if (picker.current) picker.current.value = "";
    if (!chosen) return;
    if (!RECEIPT_TYPES.includes(chosen.type)) return toast.error("Use a JPG, PNG or PDF");
    if (chosen.size > RECEIPT_MAX_MB * 1024 * 1024) return toast.error(`The receipt must be ${RECEIPT_MAX_MB} MB or smaller`);
    setFile(chosen);
  };

  const open = () => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const submit = () => {
    if (!file || !confirmed) return;
    upload.mutate(
      { id, file },
      {
        onSuccess: () => {
          toast.success(`Receipt uploaded for ${request ? customerName(request) : "the customer"}`);
          router.push("/experience-rewards");
        },
        onError: (error) => {
          const { forbidden, message } = receiptError(error);
          toast.error(forbidden ? "Your role can't upload receipts" : message);
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-24 text-gray-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <ReceiptText className="mx-auto h-9 w-9 text-gray-300" />
        <p className="mt-3 font-medium text-gray-900">This reward isn&apos;t waiting for a receipt</p>
        <p className="mt-1 text-sm text-gray-500">It may already have one, or it&apos;s no longer pending.</p>
        <Link href="/experience-rewards" className="mt-5 inline-block text-sm font-medium text-orange-600 hover:underline">
          Back to Experience Rewards
        </Link>
      </div>
    );
  }

  const name = customerName(request);
  const details: [string, string][] = [
    ["Customer", name],
    ["Reward", request.display_code],
    ...(request.table_number ? ([["Table", String(request.table_number)]] as [string, string][]) : []),
    ...(request.guests ? ([["Guests", String(request.guests)]] as [string, string][]) : []),
    ["Business", business?.business_name ?? "—"],
  ];

  return (
    <div className="mx-auto max-w-md space-y-5 pb-28">
      <div className="flex items-center gap-3">
        <Link href="/experience-rewards" aria-label="Back" className="rounded-full p-1 text-gray-700 hover:bg-gray-100">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold text-gray-900">Upload Receipt</h1>
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
        <VideoThumb request={request} className="h-14 w-14" />
        <div className="min-w-0">
          <p className="truncate font-semibold text-gray-900">{name}</p>
          <p className="text-xs text-gray-500">Experience Reward · {request.display_code}</p>
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold text-gray-900">
          Upload Receipt <span className="text-red-500">*</span>
        </p>
        <p className="text-xs text-gray-500">Add a clear photo of the customer&apos;s dining receipt. It can&apos;t be changed after you submit.</p>

        {!file ? (
          <div className="mt-3 flex flex-col items-center rounded-2xl border border-dashed border-orange-300 bg-orange-50/40 px-4 py-6 text-center">
            <ReceiptText className="h-7 w-7 text-orange-500" />
            <p className="mt-2 text-sm font-medium text-gray-900">Upload Receipt</p>
            <p className="text-xs text-gray-500">Take a photo or choose from your gallery (JPG, PNG or PDF, up to {RECEIPT_MAX_MB} MB)</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => camera.current?.click()}
                className="flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
              >
                <Camera className="h-3.5 w-3.5" /> Take Photo
              </button>
              <button
                type="button"
                onClick={() => picker.current?.click()}
                className="flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50"
              >
                <ImagePlus className="h-3.5 w-3.5" /> Choose File
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gray-100">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt="Receipt preview" className="h-full w-full object-cover" />
              ) : (
                <FileText className="h-5 w-5 text-red-500" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">{file.name}</p>
              <p className="text-xs text-gray-500">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
            </div>
            <button type="button" onClick={open} aria-label="View receipt" className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100">
              <Eye className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove receipt" className="rounded-full p-1.5 text-red-500 hover:bg-red-50">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
        {/* capture opens the camera on phones; elsewhere it falls back to the file picker */}
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label="Take a photo of the receipt" onChange={(e) => pick(e.target.files?.[0])} />
        <input ref={picker} type="file" accept=".jpg,.jpeg,.png,.pdf" hidden aria-label="Choose the receipt file" onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      <div>
        <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-gray-900">
          <UserRound className="h-4 w-4" /> Confirm Details
        </p>
        <dl className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white px-4 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3 py-2.5">
              <dt className="text-gray-500">{label}</dt>
              <dd className="text-right font-medium text-gray-900">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-800">
        <Checkbox checked={confirmed} onCheckedChange={(v) => setConfirmed(v === true)} className="mt-0.5 data-[state=checked]:border-orange-600 data-[state=checked]:bg-orange-600" />
        <span>
          I confirm this receipt is from a valid transaction at <strong>{business?.business_name ?? "this business"}</strong>.
        </span>
      </label>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-100 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-md">
          <button
            type="button"
            onClick={submit}
            disabled={!file || !confirmed || upload.isPending}
            className={cn("flex w-full items-center justify-center gap-2 rounded-full bg-orange-600 py-3 text-sm font-semibold text-white hover:bg-orange-700", (!file || !confirmed) && "opacity-50")}
          >
            {upload.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Submit Receipt
          </button>
        </div>
      </div>
    </div>
  );
}
