import Link from "next/link";
import { notFound } from "next/navigation";
import {
  formatDateTime,
  formatKRW,
  getReceipt,
  type ReceiptWithItems,
} from "../../lib/api";
import DeleteButton from "./delete-button";

export const dynamic = "force-dynamic";

export default async function ReceiptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data: ReceiptWithItems | null = await getReceipt(id);
  if (!data) notFound();

  const itemsTotal = data.items.reduce((s, it) => s + it.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/"
            className="text-sm text-blue-600 hover:underline"
          >
            ← 대시보드로
          </Link>
          <h1 className="mt-2 text-2xl font-bold">{data.merchant}</h1>
          <p className="text-sm text-gray-500">{formatDateTime(data.txAt)}</p>
        </div>
        <DeleteButton id={data.id} />
      </div>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <Info label="합계" value={formatKRW(data.totalAmount)} highlight />
        <Info
          label="부가세"
          value={data.taxAmount != null ? formatKRW(data.taxAmount) : "-"}
        />
        <Info label="결제수단" value={data.paymentMethod ?? "-"} />
        <Info
          label="카드"
          value={data.cardLast4 ? `****${data.cardLast4}` : "-"}
        />
      </section>

      <section className="rounded-lg border bg-white shadow-sm">
        <div className="border-b px-6 py-4">
          <h2 className="text-lg font-semibold">품목 ({data.items.length}건)</h2>
        </div>
        {data.items.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-gray-400">
            등록된 품목이 없습니다.
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b bg-gray-50 text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-6 py-3">상품명</th>
                <th className="px-6 py-3 text-right">수량</th>
                <th className="px-6 py-3 text-right">단가</th>
                <th className="px-6 py-3 text-right">금액</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((it) => (
                <tr key={it.id} className="border-b">
                  <td className="px-6 py-3">{it.name}</td>
                  <td className="px-6 py-3 text-right">{it.quantity}</td>
                  <td className="px-6 py-3 text-right text-gray-600">
                    {formatKRW(it.unitPrice)}
                  </td>
                  <td className="px-6 py-3 text-right font-medium">
                    {formatKRW(it.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 font-semibold">
                <td className="px-6 py-3" colSpan={3}>
                  품목 합계
                </td>
                <td className="px-6 py-3 text-right">
                  {formatKRW(itemsTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </section>

      {data.memo && (
        <section className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="mb-2 text-sm font-semibold text-gray-600">메모</h2>
          <p className="whitespace-pre-wrap text-sm">{data.memo}</p>
        </section>
      )}

      <details className="rounded-lg border bg-white p-6 shadow-sm">
        <summary className="cursor-pointer text-sm font-semibold text-gray-600">
          OCR 원본 데이터
        </summary>
        <pre className="mt-3 overflow-x-auto rounded bg-gray-50 p-3 text-xs">
          {JSON.stringify(data.rawOcr, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function Info({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase text-gray-500">{label}</p>
      <p
        className={
          highlight ? "mt-1 text-xl font-bold" : "mt-1 text-base font-semibold"
        }
      >
        {value}
      </p>
    </div>
  );
}
