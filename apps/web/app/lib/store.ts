import "server-only";
import { createClient, type DbClient } from "@repo/db";
import { receiptItems, receipts } from "@repo/db/schema";
import { asc, desc, eq } from "drizzle-orm";

export type ReceiptItem = {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  sortOrder: number;
};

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
  items: ReceiptItem[];
};

let _db: DbClient | null = null;

function db(): DbClient {
  if (_db) return _db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  _db = createClient(url);
  return _db;
}

function serializeReceipt(row: typeof receipts.$inferSelect): Omit<Receipt, "items"> {
  return {
    id: row.id,
    merchant: row.merchant,
    txAt: row.txAt.toISOString(),
    totalAmount: row.totalAmount,
    taxAmount: row.taxAmount,
    paymentMethod: row.paymentMethod,
    cardLast4: row.cardLast4,
    memo: row.memo,
    rawOcr: row.rawOcr,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeItem(it: typeof receiptItems.$inferSelect): ReceiptItem {
  return {
    id: it.id,
    name: it.name,
    quantity: it.quantity,
    unitPrice: it.unitPrice,
    amount: it.amount,
    sortOrder: it.sortOrder,
  };
}

export async function list(): Promise<Omit<Receipt, "items">[]> {
  const rows = await db()
    .select()
    .from(receipts)
    .orderBy(desc(receipts.txAt));
  return rows.map(serializeReceipt);
}

export async function get(id: string): Promise<Receipt | null> {
  const [row] = await db().select().from(receipts).where(eq(receipts.id, id));
  if (!row) return null;
  const items = await db()
    .select()
    .from(receiptItems)
    .where(eq(receiptItems.receiptId, id))
    .orderBy(asc(receiptItems.sortOrder));
  return { ...serializeReceipt(row), items: items.map(serializeItem) };
}

export type CreateInput = {
  merchant: string;
  txAt: string;
  totalAmount: number;
  taxAmount?: number | null;
  paymentMethod?: string | null;
  cardLast4?: string | null;
  memo?: string | null;
  rawOcr?: unknown;
  items?: Array<{
    name: string;
    quantity?: number;
    unitPrice?: number;
    amount: number;
  }>;
};

export async function create(input: CreateInput): Promise<Receipt> {
  const [inserted] = await db()
    .insert(receipts)
    .values({
      merchant: input.merchant,
      txAt: new Date(input.txAt),
      totalAmount: input.totalAmount,
      taxAmount: input.taxAmount ?? null,
      paymentMethod: input.paymentMethod ?? null,
      cardLast4: input.cardLast4 ?? null,
      memo: input.memo ?? null,
      rawOcr: input.rawOcr ?? null,
    })
    .returning();
  if (!inserted) throw new Error("insert returned no row");

  const itemRows = (input.items ?? []).map((it, idx) => ({
    receiptId: inserted.id,
    name: it.name,
    quantity: it.quantity ?? 1,
    unitPrice: it.unitPrice ?? 0,
    amount: it.amount,
    sortOrder: idx,
  }));
  const insertedItems = itemRows.length
    ? await db().insert(receiptItems).values(itemRows).returning()
    : [];

  return {
    ...serializeReceipt(inserted),
    items: insertedItems.map(serializeItem),
  };
}

export type PatchInput = Partial<{
  merchant: string;
  txAt: string;
  totalAmount: number;
  taxAmount: number | null;
  paymentMethod: string | null;
  cardLast4: string | null;
  memo: string | null;
}>;

export async function update(
  id: string,
  patch: PatchInput,
): Promise<Receipt | null> {
  const values: Record<string, unknown> = {};
  if (patch.merchant !== undefined) values.merchant = patch.merchant;
  if (patch.txAt !== undefined) values.txAt = new Date(patch.txAt);
  if (patch.totalAmount !== undefined) values.totalAmount = patch.totalAmount;
  if (patch.taxAmount !== undefined) values.taxAmount = patch.taxAmount;
  if (patch.paymentMethod !== undefined)
    values.paymentMethod = patch.paymentMethod;
  if (patch.cardLast4 !== undefined) values.cardLast4 = patch.cardLast4;
  if (patch.memo !== undefined) values.memo = patch.memo;

  if (Object.keys(values).length === 0) return get(id);

  const [updated] = await db()
    .update(receipts)
    .set(values)
    .where(eq(receipts.id, id))
    .returning();
  if (!updated) return null;
  return get(id);
}

export async function remove(id: string): Promise<boolean> {
  const deleted = await db()
    .delete(receipts)
    .where(eq(receipts.id, id))
    .returning({ id: receipts.id });
  return deleted.length > 0;
}
