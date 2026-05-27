"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PUBLIC_API_URL } from "../../lib/api";

export default function DeleteButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function onDelete() {
    if (!confirm("이 영수증을 삭제할까요?")) return;
    setBusy(true);
    try {
      const res = await fetch(`${PUBLIC_API_URL}/receipts/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`삭제 실패: ${res.status}`);
      router.push("/");
      router.refresh();
    } catch (e) {
      alert(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={busy}
      className="rounded border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
    >
      {busy ? "삭제 중..." : "삭제"}
    </button>
  );
}
