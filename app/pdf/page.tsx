"use client";

import { useCallback, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Loader2 } from "lucide-react";
import { imagesToPdf } from "@/lib/pdf";

export default function PdfPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>("output.pdf");

  const pickFiles = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const onChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files ? Array.from(e.target.files) : [];
    if (list.length === 0) return;
    setError(null);
    setPdfUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setFiles(list);
    e.target.value = "";
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const list = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    if (list.length === 0) return;
    setError(null);
    setPdfUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
    setFiles(list);
  }, []);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const reset = useCallback(() => {
    setFiles((prev) => {
      return [];
    });
    setError(null);
    setPending(false);
    setPdfUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }, []);

  const generate = useCallback(async () => {
    if (files.length === 0 || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await imagesToPdf(files);
      if (!res.ok) {
        setError(res.error);
        setPdfUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return null;
        });
        return;
      }
      const url = URL.createObjectURL(res.file);
      setPdfUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return url;
      });
      setPdfName(res.file.name);
    } finally {
      setPending(false);
    }
  }, [files, pending]);

  const download = useCallback(() => {
    if (!pdfUrl) return;
    const a = document.createElement("a");
    a.href = pdfUrl;
    a.download = pdfName;
    a.rel = "noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, [pdfName, pdfUrl]);

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        className="hidden"
        onChange={onChange}
      />
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-sm font-medium uppercase tracking-wider text-[var(--muted)]">
              tekisuto
            </h1>
            <p className="mt-1 text-xl font-semibold text-[var(--text)]">
              画像 → PDF（ブラウザ完結）
            </p>
          </div>
          <a
            href="/"
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:border-indigo-500/60 hover:bg-[#111827] transition"
          >
            画像変換へ →
          </a>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-6">
          <div className="md:col-span-7">
            <div
              onClick={pickFiles}
              onDrop={onDrop}
              onDragOver={onDragOver}
              className="group h-[260px] cursor-pointer select-none rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/70 p-6 transition-colors hover:border-indigo-500/60"
            >
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[#0a0a0a]">
                  <ImageIcon className="h-5 w-5 text-indigo-300" />
                </div>
                <p className="text-sm font-medium text-[var(--text)]">
                  JPEG / PNG / WebP をドラッグ＆ドロップ
                </p>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  またはクリックして選択（最大32枚 / 1枚10MBまで）
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-5">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-emerald-300" />
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  spec
                </p>
              </div>
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--muted)]">
                <li>入力: JPEG / PNG / WebP のみ対応</li>
                <li>1度に最大 32 枚、1枚あたり最大 10MB</li>
                <li>各画像は 1 ページとしてそのまま埋め込み（余白なし）</li>
                <li>長辺が極端に大きい画像はエラーにします（メモリ保護のため）</li>
              </ul>
            </div>
          </div>

          <div className="md:col-span-12">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  queue
                </p>
                <p className="text-xs text-[var(--muted)]">{files.length} files</p>
              </div>

              {error && (
                <p className="text-sm text-red-400" role="alert">
                  {error}
                </p>
              )}

              {files.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">
                  変換したい画像を追加してください。選択された順に PDF のページとして並びます。
                </p>
              ) : (
                <ul className="max-h-52 space-y-1 overflow-auto text-sm text-[var(--text)]">
                  {files.map((f) => (
                    <li key={f.name} className="truncate text-xs text-[var(--muted)]">
                      {f.name}
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={generate}
                  disabled={pending || files.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-60 transition"
                >
                  {pending && <Loader2 className="h-4 w-4 animate-spin" />}
                  PDFを生成
                </button>
                <button
                  type="button"
                  onClick={reset}
                  disabled={pending && !pdfUrl && files.length === 0}
                  className="text-xs text-[var(--muted)] underline-offset-4 hover:underline"
                >
                  リセット
                </button>

                {pdfUrl && (
                  <button
                    type="button"
                    onClick={download}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[#0a0a0a] px-3 py-1.5 text-xs hover:bg-[var(--surface)] transition"
                  >
                    生成された PDF を保存
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

