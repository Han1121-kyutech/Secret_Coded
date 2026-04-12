"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function DemoModeGuard() {
  const searchParams = useSearchParams();
  const [isDemo, setIsDemo] = useState(false);

  useEffect(() => {
    // 1. URLパラメータとCookieの両方をチェックする
    const hasParam = searchParams.get("demo") === "true";
    const hasCookie = document.cookie.includes("demo_mode=true");

    if (hasParam || hasCookie) {
      setIsDemo(true);

      // 2. パラメータはあるがCookieがない場合、ブラウザにCookieを感染させる（1日間有効）
      if (hasParam && !hasCookie) {
        document.cookie = "demo_mode=true; path=/; max-age=86400";
      }

      // 3. UIの物理的制限（既存のまま）
      const timer = setTimeout(() => {
        const actionButtons = document.querySelectorAll(
          'button[type="submit"], .btn-primary, button:not([type="button"])',
        );
        actionButtons.forEach((btn) => {
          const b = btn as HTMLButtonElement;
          b.disabled = true;
          b.style.opacity = "0.4";
          b.style.cursor = "not-allowed";
        });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  if (!isDemo) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        backgroundColor: "#ef4444",
        color: "white",
        textAlign: "center",
        padding: "8px 0",
        fontSize: "12px",
        fontWeight: "bold",
        zIndex: 9999,
      }}
    >
      DEMO MODE：閲覧専用（データの保存は制限されています）
    </div>
  );
}
