import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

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

const DATA_DIR = path.resolve(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "receipts.json");

let writeChain: Promise<unknown> = Promise.resolve();

async function readAll(): Promise<Receipt[]> {
  try {
    const txt = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(txt);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

async function writeAll(rows: Receipt[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(rows, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeChain.then(() => fn());
  writeChain = run.catch(() => undefined);
  return run;
}

export async function list(): Promise<Omit<Receipt, "items">[]> {
  const rows = await readAll();
  return rows
    .map(({ items: _items, ...rest }) => rest)
    .sort((a, b) => b.txAt.localeCompare(a.txAt));
}

export async function get(id: string): Promise<Receipt | null> {
  const rows = await readAll();
  return rows.find((r) => r.id === id) ?? null;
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
  return locked(async () => {
    const rows = await readAll();
    const receipt: Receipt = {
      id: randomUUID(),
      merchant: input.merchant,
      txAt: input.txAt,
      totalAmount: input.totalAmount,
      taxAmount: input.taxAmount ?? null,
      paymentMethod: input.paymentMethod ?? null,
      cardLast4: input.cardLast4 ?? null,
      memo: input.memo ?? null,
      rawOcr: input.rawOcr ?? null,
      createdAt: new Date().toISOString(),
      items: (input.items ?? []).map((it, idx) => ({
        id: randomUUID(),
        name: it.name,
        quantity: it.quantity ?? 1,
        unitPrice: it.unitPrice ?? 0,
        amount: it.amount,
        sortOrder: idx,
      })),
    };
    rows.push(receipt);
    await writeAll(rows);
    return receipt;
  });
}

export type PatchInput = Partial<
  Pick<
    Receipt,
    | "merchant"
    | "txAt"
    | "totalAmount"
    | "taxAmount"
    | "paymentMethod"
    | "cardLast4"
    | "memo"
  >
>;

export async function update(
  id: string,
  patch: PatchInput,
): Promise<Receipt | null> {
  return locked(async () => {
    const rows = await readAll();
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const current = rows[idx]!;
    rows[idx] = { ...current, ...patch };
    await writeAll(rows);
    return rows[idx]!;
  });
}

export async function remove(id: string): Promise<boolean> {
  return locked(async () => {
    const rows = await readAll();
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    rows.splice(idx, 1);
    await writeAll(rows);
    return true;
  });
}
