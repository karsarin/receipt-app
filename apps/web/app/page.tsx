import Link from "next/link";
import {
  formatDateTime,
  formatKRW,
  listReceipts,
  type Receipt,
} from "./lib/api";

export const dynamic = "force-dynamic";

type Bucket = { merchant: string; total: number; count: number };

function bucketByMerchant(rows: Receipt[]): Bucket[] {
  const map = new Map<string, Bucket>();
  for (const r of rows) {
    const cur = map.get(r.merchant) ?? {
      merchant: r.merchant,
      total: 0,
      count: 0,
    };
    cur.total += r.totalAmount;
    cur.count += 1;
    map.set(r.merchant, cur);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

function bucketByDay(rows: Receipt[]): Array<{ day: string; total: number }> {
  const map = new Map<string, number>();
  for (const r of rows) {
    const day = r.txAt.slice(0, 10);
    map.set(day, (map.get(day) ?? 0) + r.totalAmount);
  }
  return [...map.entries()]
    .map(([day, total]) => ({ day, total }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

export default async function DashboardPage() {
  let rows: Receipt[] = [];
  let error: string | null = null;
  try {
    rows = await listReceipts();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const now = new Date();
  const thisMonth = rows.filter((r) => {
    const d = new Date(r.txAt);
    return (
      d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    );
  });
  const totalThisMonth = thisMonth.reduce((s, r) => s + r.totalAmount, 0);
  const totalAll = rows.reduce((s, r) => s + r.totalAmount, 0);
  const byMerchant = bucketByMerchant(rows).slice(0, 8);
  const byDay = bucketByDay(rows).slice(-14);
  const maxDay = byDay.reduce((m, d) => Math.max(m, d.total), 0);
  const maxMerchant = byMerchant.reduce((m, b) => Math.max(m, b.total), 0);

  if (error) {
    return (
      <div className="rounded border border-red-300 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-semibold">API 연결 실패</p>
        <p className="mt-1">{error}</p>
        <p className="mt-2 text-xs">
          API 서버(http://localhost:3001)와 DATABASE_URL 환경변수를 확인하세요.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">대시보드</h1>
        <p className="text-sm text-gray-500">
          {now.getFullYear()}년 {now.getMonth() + 1}월 기준
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Stat label="이번 달 지출" value={formatKRW(totalThisMonth)} />
        <Stat label="이번 달 건수" value={`${thisMonth.length}건`} />
        <Stat label="전체 지출" value={formatKRW(totalAll)} />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">최근 일별 지출</h2>
          {byDay.length === 0 ? (
            <p className="text-sm text-gray-400">데이터가 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {byDay.map((d) => (
                <li key={d.day}>
                  <div className="mb-1 flex justify-between text-xs text-gray-600">
                    <span>{d.day}</span>
                    <span className="font-medium">{formatKRW(d.total)}</span>
                  </div>
                  <div className="h-2 rounded bg-gray-100">
                    <div
                      className="h-2 rounded bg-blue-500"
                      style={{
                        width:
                          maxDay > 0 ? `${(d.total / maxDay) * 100}%` : "0%",
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold">매장별 지출 Top 8</h2>
          {byMerchant.length === 0 ? (
            <p className="text-sm text-gray-400">데이터가 없습니다.</p>
          ) : (
            <ul className="space-y-2">
              {byMerchant.map((b) => (
                <li key={b.merchant}>
                  <div className="mb-1 flex justify-between text-xs text-gray-600">
                    <span className="truncate">{b.merchant}</span>
                    <span className="font-medium">
                      {formatKRW(b.total)} ({b.count}건)
                    </span>
                  </div>
                  <div className="h-2 rounded bg-gray-100">
                    <div
                      className="h-2 rounded bg-emerald-500"
                      style={{
                        width:
                          maxMerchant > 0
                            ? `${(b.total / maxMerchant) * 100}%`
                            : "0%",
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-lg border bg-white shadow-sm">
        <div className="flex items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">최근 영수증</h2>
          <Link
            href="/upload"
            className="text-sm text-blue-600 hover:underline"
          >
            + 추가
          </Link>
        </div>
        {rows.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-gray-400">
            아직 등록된 영수증이 없습니다.{" "}
            <Link href="/upload" className="text-blue-600 hover:underline">
              영수증 추가하기
            </Link>
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs uppercase text-gray-500">
              <tr>
                <th className="px-6 py-3">매장</th>
                <th className="px-6 py-3">일시</th>
                <th className="px-6 py-3">결제수단</th>
                <th className="px-6 py-3 text-right">금액</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 20).map((r) => (
                <tr key={r.id} className="border-b hover:bg-gray-50">
                  <td className="px-6 py-3 font-medium">{r.merchant}</td>
                  <td className="px-6 py-3 text-gray-600">
                    {formatDateTime(r.txAt)}
                  </td>
                  <td className="px-6 py-3 text-gray-600">
                    {r.paymentMethod ?? "-"}
                    {r.cardLast4 ? ` (****${r.cardLast4})` : ""}
                  </td>
                  <td className="px-6 py-3 text-right font-semibold">
                    {formatKRW(r.totalAmount)}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <Link
                      href={`/receipts/${r.id}`}
                      className="text-blue-600 hover:underline"
                    >
                      상세
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-white p-6 shadow-sm">
      <p className="text-xs font-medium uppercase text-gray-500">{label}</p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}
