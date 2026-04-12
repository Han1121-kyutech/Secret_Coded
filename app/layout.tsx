import type { Metadata } from "next";
import "./globals.css";
import { Suspense } from "react";
import DemoModeGuard from "./DemoModeGuard";

export const metadata: Metadata = {
  title: "tekisuto — 使い捨てテキスト共有",
  description: "1回見たら消える。爆速・使い捨てテキスト共有",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="dark">
      <body className="antialiased min-h-screen bg-[var(--bg)] text-[var(--text)]">
        {/* useSearchParamsを使うコンポーネントはSuspenseで囲むのがNext.jsの鉄則 */}
        <Suspense fallback={null}>
          <DemoModeGuard />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
