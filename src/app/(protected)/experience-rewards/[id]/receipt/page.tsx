"use client";

import { use } from "react";
import { UploadReceipt } from "@/components/experience-rewards/UploadReceipt";

/** Upload the customer's dining receipt for one reward (FE-56) */
export default function UploadReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <UploadReceipt key={id} id={id} />;
}
