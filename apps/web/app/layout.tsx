import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Receipt App",
  description: "영수증 지출관리",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        <header className="border-b bg-white">
          <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-bold">
              영수증 지출관리
            </Link>
            <div className="flex gap-4 text-sm">
              <Link href="/" className="hover:text-blue-600">
                대시보드
              </Link>
              <Link
                href="/upload"
                className="rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-700"
              >
                + 영수증 추가
              </Link>
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
