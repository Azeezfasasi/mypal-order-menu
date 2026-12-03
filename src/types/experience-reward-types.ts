// Experience Rewards receipt uploads for waiters (FE-56; BE-50 business guide).

export interface ReceiptRequestMedia {
  type: "video" | "image" | string;
  url: string;
  thumbnail_url?: string | null;
  duration_seconds?: number | null;
}

/** A PENDING reward submission that has no receipt yet */
export interface ReceiptRequest {
  id: string;
  display_code: string;
  status: string;
  receipt_url: string | null;
  customer: { firstname?: string | null; lastname?: string | null } | null;
  media?: ReceiptRequestMedia[];
  /** Not in the guide's example; shown when the API sends them */
  created_at?: string;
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
