export const API_URL = process.env.API_URL ?? "http://localhost:3001";
export const PUBLIC_API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type Receipt = {
  id: string;
  merchant: string;
  txAt: string;
  totalAmount: number;
  taxAmount: number | null;
  paymentMethod: string | null;
  cardLast4: string | null;
  memo: string | null;
  rawOcr: unknown;
  createdAt: string;
};

export type ReceiptItem = {
  id: string;
  receiptId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  sortOrder: number;
};

export type ReceiptWithItems = Receipt & { items: ReceiptItem[] };

export type ExtractedReceipt = {
  merchant?: string;
  transaction_datetime?: string;
  total_amount?: number;
  tax_amount?: number;
  payment_method?: string;
  card_company?: string;
  card_last4?: string;
  items?: Array<{
    name?: string;
    quantity?: number;
    unit_price?: number;
    amount?: number;
  }>;
};

export async function listReceipts(): Promise<Receipt[]> {
  const res = await fetch(`${API_URL}/receipts`, { cache: "no-store" });
  if (!res.ok) throw new Error(`list ${res.status}`);
  return res.json();
}

export async function getReceipt(id: string): Promise<ReceiptWithItems | null> {
  const res = await fetch(`${API_URL}/receipts/${id}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`get ${res.status}`);
  return res.json();
}

export function formatKRW(n: number): string {
  return new Intl.NumberFormat("ko-KR").format(n) + "원";
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}
