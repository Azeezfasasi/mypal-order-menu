// Experience Rewards receipt uploads for waiters (FE-56; BE-50 business guide).

export interface ReceiptRequestMedia {
  type: "video" | "image" | string;
  url: string;
  thumbnail_url?: string | null;
  duration_seconds?: number | null;
}

/** receipt-requests ?status: PENDING (no receipt yet, the default), VERIFIED (receipt uploaded) or ALL (BE-50) */
export type ReceiptRequestStatus = "PENDING" | "VERIFIED" | "ALL";

/** A PENDING reward submission; receipt_url is set once a receipt was uploaded (the Verified tab) */
export interface ReceiptRequest {
  id: string;
  display_code: string;
  status: string;
  receipt_url: string | null;
  customer: { firstname?: string | null; lastname?: string | null } | null;
  media?: ReceiptRequestMedia[];
  /** When the customer submitted the reward ("5 min ago") */
  created_at?: string;
  /** From the customer's latest Fine Dining or Buffet reservation at the business; null if none */
  table_number?: string | number | null;
  guests?: number | null;
}

export interface ReceiptRequestsPage {
  data: ReceiptRequest[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export interface ReceiptUploadResult {
  id: string;
  status: string;
  receipt_url: string;
}
