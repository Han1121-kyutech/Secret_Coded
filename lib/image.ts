import imageCompression from "browser-image-compression";

export type OutputFormat = "webp" | "png" | "jpg";

export type ProcessImageOptions = {
  /** 出力横幅（px）。未指定ならリサイズしない */
  width?: number;
  /** 0.1〜1.0（JPEG/WebP向け）。未指定なら 0.82 */
  quality?: number;
  /** 出力フォーマット */
  format: OutputFormat;
  /** 0〜100 の進捗（概算） */
  onProgress?: (percent: number) => void;
};

export function formatToMime(format: OutputFormat): string {
  switch (format) {
    case "webp":
      return "image/webp";
    case "png":
      return "image/png";
    case "jpg":
      return "image/jpeg";
  }
}

export function formatToExt(format: OutputFormat): string {
  switch (format) {
    case "webp":
      return "webp";
    case "png":
      return "png";
    case "jpg":
      return "jpg";
  }
}

function stripExt(name: string) {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

function safeBaseName(name: string) {
  // zip/保存向け: 制御文字・パス区切りを除去
  return name.replace(/[\\\/:*?"<>|\u0000-\u001F]/g, "_").slice(0, 180);
}

export type ProcessImageResult =
  | { ok: true; file: File; original: File }
  | { ok: false; error: string; original: File };

/**
 * ブラウザ完結で画像を「リサイズ + 圧縮 + フォーマット変換」する。
 * - WebWorker を使い UI スレッドのブロックを抑える
 * - 出力は File で返す（そのままダウンロード/ZIP化可能）
 */
export async function processImage(
  original: File,
  options: ProcessImageOptions
): Promise<ProcessImageResult> {
  if (!(original instanceof File)) {
    return { ok: false, error: "ファイルが不正です。", original } as const;
  }
  if (!original.type.startsWith("image/")) {
    return { ok: false, error: "画像ファイルではありません。", original } as const;
  }

  const width =
    typeof options.width === "number" && Number.isFinite(options.width)
      ? Math.max(1, Math.round(options.width))
      : undefined;

  const quality =
    typeof options.quality === "number" && Number.isFinite(options.quality)
      ? Math.min(1, Math.max(0.1, options.quality))
      : 0.82;

  const fileType = formatToMime(options.format);

  try {
    const out = await imageCompression(original, {
      maxWidthOrHeight: width,
      initialQuality: quality,
      fileType,
      useWebWorker: true,
      onProgress: (p) => options.onProgress?.(Math.max(0, Math.min(100, p))),
    });

    const ext = formatToExt(options.format);
    const base = safeBaseName(stripExt(original.name) || "image");
    const suffix = width ? `-w${width}` : "";
    const outName = `${base}${suffix}.${ext}`;

    // browser-image-compression は File を返すが、名前が維持されないことがあるため作り直す
    const file = new File([out], outName, { type: fileType, lastModified: Date.now() });
    return { ok: true, file, original } as const;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "不明なエラー";
    return { ok: false, error: `処理に失敗しました: ${msg}`, original } as const;
  }
}

