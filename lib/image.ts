import imageCompression from "browser-image-compression";

export type OutputFormat = "webp" | "png" | "jpg";
export type InputFormat = "jpeg" | "png" | "webp" | "unknown";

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

function u8startsWith(buf: Uint8Array, sig: number[]) {
  if (buf.length < sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (buf[i] !== sig[i]) return false;
  }
  return true;
}

function ascii(buf: Uint8Array, start: number, len: number) {
  let s = "";
  for (let i = 0; i < len && start + i < buf.length; i += 1) {
    s += String.fromCharCode(buf[start + i]!);
  }
  return s;
}

export async function detectInputFormat(file: File): Promise<InputFormat> {
  // まず MIME で判定（ただし空/不正な場合があるのでシグネチャも見る）
  if (file.type === "image/jpeg") return "jpeg";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";

  try {
    const head = new Uint8Array(await file.slice(0, 32).arrayBuffer());

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (u8startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
    // JPEG: FF D8 FF
    if (u8startsWith(head, [0xff, 0xd8, 0xff])) return "jpeg";
    // WEBP: "RIFF"...."WEBP"
    if (ascii(head, 0, 4) === "RIFF" && ascii(head, 8, 4) === "WEBP") return "webp";
  } catch {
    // ignore
  }

  return "unknown";
}

export async function validateSupportedInput(file: File): Promise<
  | { ok: true; format: Exclude<InputFormat, "unknown"> }
  | { ok: false; error: string }
> {
  const fmt = await detectInputFormat(file);
  if (fmt === "unknown") {
    return {
      ok: false,
      error:
        "未対応の形式です。入力は JPEG / PNG / WebP のみに対応しています（PDF/HEIC/GIF等は不可）。",
    };
  }
  return { ok: true, format: fmt };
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

  // “確実にできる”範囲に入力を限定（JPEG/PNG/WebPのみ）
  const supported = await validateSupportedInput(original);
  if (!supported.ok) {
    return { ok: false, error: supported.error, original } as const;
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
    return {
      ok: false,
      error: `処理に失敗しました（入力が壊れている/非対応の可能性）: ${msg}`,
      original,
    } as const;
  }
}

