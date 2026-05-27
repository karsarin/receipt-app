"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PUBLIC_API_URL, type ExtractedReceipt } from "../lib/api";

type FormItem = {
  name: string;
  quantity: number;
  unitPrice: number;
  amount: number;
};

type FormState = {
  merchant: string;
  txAt: string; // datetime-local 형식
  totalAmount: number;
  taxAmount: number | "";
  paymentMethod: string;
  cardLast4: string;
  memo: string;
  items: FormItem[];
};

const EMPTY_FORM: FormState = {
  merchant: "",
  txAt: "",
  totalAmount: 0,
  taxAmount: "",
  paymentMethod: "",
  cardLast4: "",
  memo: "",
  items: [],
};

function toDatetimeLocal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function extractedToForm(e: ExtractedReceipt): FormState {
  return {
    merchant: e.merchant ?? "",
    txAt: toDatetimeLocal(e.transaction_datetime),
    totalAmount: e.total_amount ?? 0,
    taxAmount: e.tax_amount ?? "",
    paymentMethod: e.payment_method ?? "",
    cardLast4: e.card_last4 ?? "",
    memo: "",
    items:
      e.items?.map((it) => ({
        name: it.name ?? "",
        quantity: it.quantity ?? 1,
        unitPrice: it.unit_price ?? 0,
        amount: it.amount ?? 0,
      })) ?? [],
  };
}

export default function UploadPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [rawOcr, setRawOcr] = useState<unknown>(null);
  const [phase, setPhase] = useState<"idle" | "ocr" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setError(null);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  async function runOcr() {
    if (!file) return;
    setError(null);
    setPhase("ocr");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`${PUBLIC_API_URL}/receipts/ocr`, {
        method: "POST",
        body: fd,
      });
      if (!res.ok) throw new Error(`OCR 실패: ${res.status} ${await res.text()}`);
      const data = (await res.json()) as {
        extracted: ExtractedReceipt;
        raw: unknown;
      };
      setForm(extractedToForm(data.extracted));
      setRawOcr(data.raw);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPhase("idle");
    }
  }

  async function save() {
    if (!form.merchant || !form.txAt) {
      setError("매장명과 거래일시는 필수입니다.");
      return;
    }
    setError(null);
    setPhase("saving");
    try {
      const res = await fetch(`${PUBLIC_API_URL}/receipts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant: form.merchant,
          txAt: new Date(form.txAt).toISOString(),
          totalAmount: form.totalAmount,
          taxAmount: form.taxAmount === "" ? null : form.taxAmount,
          paymentMethod: form.paymentMethod || null,
          cardLast4: form.cardLast4 || null,
          memo: form.memo || null,
          rawOcr,
          items: form.items.filter((it) => it.name.trim()),
        }),
      });
      if (!res.ok) throw new Error(`저장 실패: ${res.status} ${await res.text()}`);
      const created = (await res.json()) as { id: string };
      router.push(`/receipts/${created.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setPhase("idle");
    }
  }

  function updateItem(idx: number, patch: Partial<FormItem>) {
    setForm((f) => ({
      ...f,
      items: f.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  }

  function removeItem(idx: number) {
    setForm((f) => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  }

  function addItem() {
    setForm((f) => ({
      ...f,
      items: [...f.items, { name: "", quantity: 1, unitPrice: 0, amount: 0 }],
    }));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">영수증 추가</h1>

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">1. 이미지 업로드</h2>
        <div className="flex flex-wrap items-start gap-4">
          <input
            type="file"
            accept="image/*,application/pdf"
            onChange={onPickFile}
            className="text-sm"
          />
          <button
            type="button"
            onClick={runOcr}
            disabled={!file || phase !== "idle"}
            className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {phase === "ocr" ? "분석 중..." : "OCR로 분석"}
          </button>
        </div>
        {preview && (
          <div className="mt-4">
            <img
              src={preview}
              alt="preview"
              className="max-h-96 rounded border"
            />
          </div>
        )}
      </section>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold">2. 내용 확인 & 수정</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="매장명 *">
            <input
              value={form.merchant}
              onChange={(e) =>
                setForm((f) => ({ ...f, merchant: e.target.value }))
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="거래일시 *">
            <input
              type="datetime-local"
              value={form.txAt}
              onChange={(e) => setForm((f) => ({ ...f, txAt: e.target.value }))}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="합계 금액">
            <input
              type="number"
              value={form.totalAmount}
              onChange={(e) =>
                setForm((f) => ({ ...f, totalAmount: Number(e.target.value) }))
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="부가세">
            <input
              type="number"
              value={form.taxAmount}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  taxAmount: e.target.value === "" ? "" : Number(e.target.value),
                }))
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="결제수단">
            <input
              value={form.paymentMethod}
              onChange={(e) =>
                setForm((f) => ({ ...f, paymentMethod: e.target.value }))
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="카드 끝 4자리">
            <input
              value={form.cardLast4}
              onChange={(e) =>
                setForm((f) => ({ ...f, cardLast4: e.target.value }))
              }
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
          <Field label="메모" className="md:col-span-2">
            <textarea
              value={form.memo}
              onChange={(e) => setForm((f) => ({ ...f, memo: e.target.value }))}
              rows={2}
              className="w-full rounded border px-3 py-2 text-sm"
            />
          </Field>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">품목</h3>
            <button
              type="button"
              onClick={addItem}
              className="rounded border px-3 py-1 text-xs hover:bg-gray-50"
            >
              + 품목 추가
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-2 py-2">상품명</th>
                  <th className="px-2 py-2 w-20">수량</th>
                  <th className="px-2 py-2 w-28">단가</th>
                  <th className="px-2 py-2 w-28">금액</th>
                  <th className="w-10"></th>
                </tr>
              </thead>
              <tbody>
                {form.items.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-2 py-4 text-center text-gray-400"
                    >
                      품목이 없습니다.
                    </td>
                  </tr>
                )}
                {form.items.map((it, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="px-2 py-1">
                      <input
                        value={it.name}
                        onChange={(e) =>
                          updateItem(idx, { name: e.target.value })
                        }
                        className="w-full rounded border px-2 py-1"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        value={it.quantity}
                        onChange={(e) =>
                          updateItem(idx, { quantity: Number(e.target.value) })
                        }
                        className="w-full rounded border px-2 py-1"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        value={it.unitPrice}
                        onChange={(e) =>
                          updateItem(idx, { unitPrice: Number(e.target.value) })
                        }
                        className="w-full rounded border px-2 py-1"
                      />
                    </td>
                    <td className="px-2 py-1">
                      <input
                        type="number"
                        value={it.amount}
                        onChange={(e) =>
                          updateItem(idx, { amount: Number(e.target.value) })
                        }
                        className="w-full rounded border px-2 py-1"
                      />
                    </td>
                    <td className="px-2 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="text-xs text-red-600 hover:underline"
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={save}
            disabled={phase !== "idle"}
            className="rounded bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {phase === "saving" ? "저장 중..." : "저장"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </span>
      {children}
    </label>
  );
}
