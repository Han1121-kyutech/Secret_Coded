"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

export default function DemoModeGuard() {
  const searchParams = useSearchParams();
  const isDemoMode = searchParams.get("demo") === "true";

  useEffect(() => {
    if (isDemoMode) {
      // 保存ボタンや送信ボタン（特に使い捨てテキスト作成ボタン）を無効化
      const actionButtons = document.querySelectorAll(
        'button[type="submit"], button:not([type="button"]), .btn-primary',
      );
      actionButtons.forEach((btn) => {
        const b = btn as HTMLButtonElement;
        b.disabled = true;
        b.style.opacity = "0.4";
        b.style.cursor = "not-allowed";
        b.title = "デモモードではテキストの作成・保存はできません";
      });

      // 入力フィールドを読み取り専用にする
      const inputs = document.querySelectorAll("input, textarea");
      inputs.forEach((input) => {
        (input as HTMLInputElement).readOnly = true;
      });
    }
  }, [isDemoMode, searchParams]);

  if (!isDemoMode) return null;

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
        padding: "6px 0",
        fontSize: "12px",
        fontWeight: "bold",
        zIndex: 9999,
        letterSpacing: "0.05em",
      }}
    >
      DEMO MODE：閲覧専用（データの作成・保存は制限されています）
    </div>
  );
}
