import { NextResponse } from "next/server";
import { extractReceipt } from "../../../lib/upstage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const apiKey = process.env.UPSTAGE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "UPSTAGE_API_KEY missing" },
      { status: 500 },
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { error: "multipart/form-data required" },
      { status: 400 },
    );
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "file field required" },
      { status: 400 },
    );
  }

  try {
    const result = await extractReceipt(file, apiKey);
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "OCR failed";
    console.error("[api/receipts/ocr]", e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
