import { NextResponse } from "next/server";
import * as store from "../../lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await store.list();
    return NextResponse.json(rows);
  } catch (e) {
    const message = e instanceof Error ? e.message : "list failed";
    console.error("[api/receipts GET]", e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: store.CreateInput;
  try {
    body = (await req.json()) as store.CreateInput;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }
  if (!body.merchant || !body.txAt || body.totalAmount == null) {
    return NextResponse.json(
      { error: "merchant, txAt, totalAmount required" },
      { status: 400 },
    );
  }

  try {
    const created = await store.create(body);
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "create failed";
    console.error("[api/receipts POST]", e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
