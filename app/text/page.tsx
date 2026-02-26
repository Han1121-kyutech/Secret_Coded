"use client";

import { useState } from "react";
import { createNote } from "@/app/actions";
import { Clipboard, Link2 } from "lucide-react";

export default function TextPage() {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setPending(true);
    const res = await createNote(text);
    setPending(false);
    if (res.ok) {
      setResult({ url: res.url });
      setText("");
    } else {
      setError(res.error);
    }
  }

  async function copyUrl() {
    if (!result?.url) return;
    try {
      await navigator.clipboard.writeText(result.url);
    } catch {
      // ignore
    }
  }

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-sm font-medium uppercase tracking-wider text-[var(--muted)]">
              tekisuto
            </h1>
            <p className="mt-1 text-xl font-semibold text-[var(--text)]">使い捨てテキスト共有</p>
          </div>
          <a
            href="/"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:border-indigo-500/60 hover:bg-[#111827] transition"
          >
            画像ツールへ →
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-6">
          <div className="md:col-span-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm md:p-6">
            <p className="mb-4 text-xs text-[var(--muted)]">
              1回開いたら消える。24時間で自動削除。
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="ここにテキストを貼り付け…"
                className="min-h-[320px] w-full resize-y rounded-lg border border-[var(--border)] bg-[#0a0a0a] px-4 py-3 text-sm text-[var(--text)] placeholder:text-[var(--muted)] focus:border-indigo-500/60 focus:outline-none focus:ring-1 focus:ring-indigo-500/40"
                disabled={pending}
                autoFocus
              />

              {error && (
                <p className="text-sm text-red-400" role="alert">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={pending || !text.trim()}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-neutral-200 disabled:pointer-events-none disabled:opacity-50"
                >
                  <Link2 className="h-4 w-4" />
                  {pending ? "発行中..." : "共有リンク発行"}
                </button>
              </div>
            </form>

            {result && (
              <div className="mt-6 rounded-lg border border-[var(--border)] bg-[#0a0a0a] p-4">
                <p className="mb-2 text-xs text-[var(--muted)]">共有用URL</p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="flex-1 break-all rounded bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--text)]">
                    {result.url}
                  </code>
                  <button
                    type="button"
                    onClick={copyUrl}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm hover:bg-[var(--surface)] transition"
                  >
                    <Clipboard className="h-4 w-4 text-indigo-300" />
                    コピー
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

