const UPSTAGE_URL = "https://api.upstage.ai/v1/information-extraction";

const RECEIPT_SCHEMA = {
  type: "json_schema",
  json_schema: {
    name: "receipt",
    schema: {
      type: "object",
      properties: {
        merchant: {
          type: "string",
          description: "매장명/상호 (예: GS25 강남대로점, 메가MGC커피 강남역점)",
        },
        transaction_datetime: {
          type: "string",
          description: "거래일시 ISO 8601 (예: 2026-05-21T11:27:08)",
        },
        total_amount: {
          type: "number",
          description: "최종 결제 합계 금액 (원 단위, 콤마/통화기호 제거)",
        },
        tax_amount: {
          type: "number",
          description: "부가세 금액 (원 단위)",
        },
        payment_method: {
          type: "string",
          description: "결제수단 (예: 신용카드, 현금)",
        },
        card_company: {
          type: "string",
          description: "카드사 (예: 국민카드, 삼성카드)",
        },
        card_last4: {
          type: "string",
          description: "카드번호 끝 4자리",
        },
        items: {
          type: "array",
          description: "구매 품목 목록",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "상품명" },
              quantity: { type: "number", description: "수량" },
              unit_price: { type: "number", description: "단가 (원)" },
              amount: { type: "number", description: "금액 (원)" },
            },
            required: ["name", "amount"],
          },
        },
      },
      required: ["merchant", "total_amount", "items"],
    },
  },
};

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

export async function extractReceipt(
  file: File,
  apiKey: string,
): Promise<{ extracted: ExtractedReceipt; raw: unknown }> {
  const buf = Buffer.from(await file.arrayBuffer());
  const base64 = buf.toString("base64");
  const mime = file.type || "application/octet-stream";
  const dataUrl = `data:${mime};base64,${base64}`;

  const body = {
    model: "information-extract",
    messages: [
      {
        role: "user",
        content: [{ type: "image_url", image_url: { url: dataUrl } }],
      },
    ],
    response_format: RECEIPT_SCHEMA,
  };

  const res = await fetch(UPSTAGE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Upstage ${res.status}: ${text}`);
  }

  const raw = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = raw?.choices?.[0]?.message?.content;
  let extracted: ExtractedReceipt = {};
  if (typeof content === "string") {
    try {
      extracted = JSON.parse(content);
    } catch {
      extracted = {};
    }
  }

  return { extracted, raw };
}
