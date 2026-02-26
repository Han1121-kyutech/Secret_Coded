"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import JSZip from "jszip";
import {
  Download,
  FileArchive,
  Image as ImageIcon,
  SlidersHorizontal,
  Trash2,
  Upload,
} from "lucide-react";
import { formatToExt, processImage, validateSupportedInput, type OutputFormat } from "@/lib/image";

type ItemStatus = "queued" | "processing" | "done" | "error";
type ImageItem = {
  id: string;
  original: File;
  originalUrl: string;
  status: ItemStatus;
  progress: number; // 0-100
  output?: File;
  outputUrl?: string;
  error?: string;
};

function uid() {
  const c = globalThis.crypto as Crypto | undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `${Date.now()}-${Math.random()}`;
}

function downloadBlobUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export default function HomePage() {
  // 変換設定
  const [format, setFormat] = useState<OutputFormat>("webp");
  const [width, setWidth] = useState<number>(1280);
  const [quality, setQuality] = useState<number>(0.82);

  // ファイル一覧
  const [items, setItems] = useState<ImageItem[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // ZIP生成
  const [zipPending, setZipPending] = useState(false);
  const [zipProgress, setZipProgress] = useState<number>(0);
  const [notice, setNotice] = useState<string | null>(null);

  // 進捗更新は頻繁に起きるので、関数参照を固定
  const updateItem = useCallback((id: string, patch: Partial<ImageItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }, []);

  const addFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;
    setNotice(null);

    void (async () => {
      const accepted: File[] = [];
      const rejected: { name: string; reason: string }[] = [];

      for (const f of files) {
        const res = await validateSupportedInput(f);
        if (res.ok) accepted.push(f);
        else rejected.push({ name: f.name, reason: res.error });
      }

      if (rejected.length > 0) {
        const names = rejected.map((r) => r.name).slice(0, 6).join(", ");
        const more = rejected.length > 6 ? ` ほか${rejected.length - 6}件` : "";
        setNotice(`未対応のファイルを除外しました: ${names}${more}`);
      }

      if (accepted.length === 0) return;
      setItems((prev) => [
        ...prev,
        ...accepted.map((f) => ({
          id: uid(),
          original: f,
          originalUrl: URL.createObjectURL(f),
          status: "queued" as const,
          progress: 0,
        })),
      ]);
    })();
  }, []);

  const onPickFiles = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const list = e.target.files ? Array.from(e.target.files) : [];
      addFiles(list);
      e.target.value = "";
    },
    [addFiles]
  );

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);
      const list = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
      addFiles(list);
    },
    [addFiles]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  }, []);

  // 並列処理（控えめ）
  const CONCURRENCY = 2;
  const runningRef = useRef(0);

  const startOne = useCallback(
    (it: ImageItem) => {
      const id = it.id;
      updateItem(id, { status: "processing", progress: 0, error: undefined });

      const snapshot = {
        format,
        width: clamp(width, 1, 8192),
        quality: clamp(quality, 0.1, 1),
      };

      const timeoutMs = 120_000;
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), timeoutMs)
      );

      void (async () => {
        try {
          const res = await Promise.race([
            processImage(it.original, {
              format: snapshot.format,
              width: snapshot.width,
              quality: snapshot.quality,
              onProgress: (p) => updateItem(id, { progress: p }),
            }),
            timeout,
          ]);

          if (res.ok) {
            const out = res.file;
            const outUrl = URL.createObjectURL(out);
            updateItem(id, { status: "done", progress: 100, output: out, outputUrl: outUrl });
          } else {
            updateItem(id, { status: "error", error: res.error, progress: 0 });
          }
        } catch (e) {
          const msg = e instanceof Error && e.message === "timeout"
            ? "処理がタイムアウトしました（巨大画像/壊れ画像の可能性）。"
            : "処理に失敗しました。";
          updateItem(id, { status: "error", error: msg, progress: 0 });
        } finally {
          runningRef.current -= 1;
        }
      })();
    },
    [format, quality, updateItem, width]
  );

  // items の変化に応じて「空きスロット分だけ」処理を開始
  useEffect(() => {
    const capacity = CONCURRENCY - runningRef.current;
    if (capacity <= 0) return;

    const queued = items.filter((it) => it.status === "queued").slice(0, capacity);
    if (queued.length === 0) return;

    for (const it of queued) {
      runningRef.current += 1;
      startOne(it);
    }
  }, [items, startOne]);

  // URL オブジェクトの後始末
  useEffect(() => {
    return () => {
      for (const it of items) {
        URL.revokeObjectURL(it.originalUrl);
        if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doneItems = useMemo(
    () => items.filter((it) => it.status === "done" && it.output),
    [items]
  );
  const allDone = useMemo(
    () => items.length > 0 && items.every((it) => it.status === "done" || it.status === "error"),
    [items]
  );

  const clearAll = useCallback(() => {
    setItems((prev) => {
      for (const it of prev) {
        URL.revokeObjectURL(it.originalUrl);
        if (it.outputUrl) URL.revokeObjectURL(it.outputUrl);
      }
      return [];
    });
    setZipPending(false);
    setZipProgress(0);
  }, []);

  const downloadOne = useCallback((it: ImageItem) => {
    if (!it.output || !it.outputUrl) return;
    downloadBlobUrl(it.outputUrl, it.output.name);
  }, []);

  const downloadZip = useCallback(async () => {
    if (zipPending) return;
    if (doneItems.length === 0) return;
    setZipPending(true);
    setZipProgress(0);
    try {
      const zip = new JSZip();
      for (const it of doneItems) {
        if (!it.output) continue;
        zip.file(it.output.name, it.output);
      }

      const blob = await zip.generateAsync(
        { type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } },
        (meta) => setZipProgress(clamp(meta.percent, 0, 100))
      );

      const url = URL.createObjectURL(blob);
      const stamp = new Date()
        .toISOString()
        .replaceAll(":", "")
        .replaceAll("-", "")
        .slice(0, 15);
      downloadBlobUrl(url, `tekisuto-images-${stamp}.zip`);
      URL.revokeObjectURL(url);
    } finally {
      setZipPending(false);
      setZipProgress(0);
    }
  }, [doneItems, zipPending]);

  const widthLabel = useMemo(() => `${clamp(width, 1, 8192)}px`, [width]);
  const qualityLabel = useMemo(() => `${Math.round(clamp(quality, 0.1, 1) * 100)}%`, [quality]);

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        multiple
        className="hidden"
        onChange={onPickFiles}
      />

      <div className="mx-auto max-w-6xl">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h1 className="text-sm font-medium uppercase tracking-wider text-[var(--muted)]">
              tekisuto
            </h1>
            <p className="mt-1 text-xl font-semibold text-[var(--text)]">
              画像リサイズ＆変換（ブラウザ完結）
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/pdf"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs hover:border-emerald-500/60 hover:bg-[#06281f] transition"
            >
              画像→PDF
            </a>
            <a
              href="/text"
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:border-emerald-500/60 hover:bg-[#06281f] transition"
            >
              テキスト共有 →
            </a>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:border-indigo-500/60 hover:bg-[#111827] transition"
            >
              <Upload className="h-4 w-4 text-indigo-300" />
              追加
            </button>
            <button
              type="button"
              onClick={clearAll}
              disabled={items.length === 0}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm hover:bg-[#0f0f0f] disabled:opacity-50 disabled:pointer-events-none transition"
            >
              <Trash2 className="h-4 w-4 text-[var(--muted)]" />
              クリア
            </button>
          </div>
        </div>

        {notice && (
          <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            {notice}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:gap-6">
          <div className="md:col-span-7 lg:col-span-8">
            <div
              onClick={() => inputRef.current?.click()}
              onDrop={onDrop}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              role="button"
              tabIndex={0}
              className={[
                "group relative h-[320px] md:h-[420px] cursor-pointer select-none rounded-xl border border-dashed p-6",
                "bg-[var(--surface)]/60 backdrop-blur transition-colors",
                isDragActive
                  ? "border-indigo-400/90 bg-indigo-500/10"
                  : "border-[var(--border)] hover:border-indigo-500/60",
              ].join(" ")}
            >
              <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500/10 via-transparent to-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <div className="relative flex h-full flex-col items-center justify-center text-center">
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border)] bg-[#0a0a0a]">
                  <ImageIcon className="h-6 w-6 text-indigo-300" />
                </div>
                <p className="text-sm font-medium text-[var(--text)]">
                  画像をドラッグ＆ドロップ
                </p>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  またはクリックして選択（複数可）
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-5 lg:col-span-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-6">
              <div className="mb-4 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-emerald-300" />
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  settings
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-xs text-[var(--muted)]">
                    出力フォーマット
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as OutputFormat)}
                    className="w-full rounded-lg border border-[var(--border)] bg-[#0a0a0a] px-3 py-2 text-sm focus:border-indigo-500/60 focus:outline-none focus:ring-1 focus:ring-indigo-500/40"
                  >
                    <option value="webp">WebP</option>
                    <option value="jpg">JPG</option>
                    <option value="png">PNG</option>
                  </select>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="block text-xs text-[var(--muted)]">長辺（最大辺）</label>
                    <span className="text-xs text-indigo-300">{widthLabel}</span>
                  </div>
                  <input
                    type="range"
                    min={320}
                    max={3840}
                    step={10}
                    value={width}
                    onChange={(e) => setWidth(Number(e.target.value))}
                    className="w-full accent-indigo-400"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="block text-xs text-[var(--muted)]">Quality</label>
                    <span className="text-xs text-emerald-300">{qualityLabel}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.01}
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-emerald-400"
                  />
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[#0a0a0a] p-3">
                  <p className="text-xs text-[var(--muted)]">
                    処理はブラウザ内で完結。サーバーへアップロードしません。入力は JPEG / PNG / WebP
                    のみ対応。Qualityは主にJPG/WebP向け（PNGは効きにくい）。
                  </p>
                  <p className="mt-1 text-[10px] text-[var(--muted)]">
                    詳細な仕様は{" "}
                    <a href="/guide" className="underline hover:text-[var(--text)]">
                      画像変換ガイド
                    </a>
                    を参照。
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-12">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  queue
                </p>
                <p className="text-xs text-[var(--muted)]">{items.length} files</p>
              </div>

              {items.length === 0 ? (
                <p className="text-sm text-[var(--muted)]">ここに処理対象が並びます。</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((it) => {
                    const ext = formatToExt(format);
                    const filename =
                      it.output?.name ?? `${it.original.name.replace(/\.[^.]+$/, "")}.${ext}`;
                    return (
                      <div
                        key={it.id}
                        className="rounded-xl border border-[var(--border)] bg-[#0a0a0a] p-3"
                      >
                        <div className="flex gap-3">
                          <img
                            src={it.outputUrl ?? it.originalUrl}
                            alt=""
                            className="h-16 w-16 rounded-lg border border-[var(--border)] object-cover"
                            loading="lazy"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-[var(--text)]">{it.original.name}</p>
                            <p className="mt-0.5 text-xs text-[var(--muted)]">
                              {it.status === "queued" && "待機中"}
                              {it.status === "processing" && "処理中"}
                              {it.status === "done" && "完了"}
                              {it.status === "error" && "失敗"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3">
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                            <div
                              className={[
                                "h-full rounded-full transition-[width] duration-200 ease-out",
                                it.status === "error"
                                  ? "bg-red-500/70"
                                  : it.status === "done"
                                  ? "bg-emerald-400/80"
                                  : "bg-indigo-400/80",
                              ].join(" ")}
                              style={{ width: `${clamp(it.progress, 0, 100)}%` }}
                            />
                          </div>
                          <div className="mt-2 flex items-center justify-between">
                            <p className="text-xs text-[var(--muted)]">
                              {it.status === "processing" ? `${Math.round(it.progress)}%` : " "}
                            </p>
                            {it.status === "done" && it.outputUrl ? (
                              <button
                                type="button"
                                onClick={() => downloadOne(it)}
                                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--surface)] transition"
                              >
                                <Download className="h-3.5 w-3.5 text-emerald-300" />
                                保存
                              </button>
                            ) : (
                              <span className="text-xs text-[var(--muted)]">
                                {it.status === "error" ? it.error : filename}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {allDone && doneItems.length > 0 && (
                <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[#0a0a0a] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <FileArchive className="h-4 w-4 text-indigo-300" />
                      <p className="text-sm font-medium text-[var(--text)]">ZIPで一括保存</p>
                    </div>
                    <button
                      type="button"
                      onClick={downloadZip}
                      disabled={zipPending}
                      className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-60 transition"
                    >
                      <FileArchive className="h-4 w-4" />
                      {zipPending ? "生成中..." : "ZIPを保存"}
                    </button>
                  </div>
                  {zipPending && (
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                      <div
                        className="h-full rounded-full bg-indigo-400/80 transition-[width] duration-200 ease-out"
                        style={{ width: `${clamp(zipProgress, 0, 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
