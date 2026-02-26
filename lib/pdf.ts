import { PDFDocument } from "pdf-lib";
import { validateSupportedInput } from "@/lib/image";

const MAX_IMAGES = 32;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB/枚（元画像）
const MAX_PAGE_PIXELS = 8000 * 8000; // 8000px * 8000px 相当の上限

export type ImagesToPdfResult =
  | { ok: true; file: File }
  | { ok: false; error: string };

export async function imagesToPdf(files: File[]): Promise<ImagesToPdfResult> {
  if (files.length === 0) {
    return { ok: false, error: "画像ファイルを選択してください。" };
  }

  const limited = files.slice(0, MAX_IMAGES);
  if (files.length > MAX_IMAGES) {
    // 上限を超えた分は黙って捨てるのではなく明示的にエラーにする
    return {
      ok: false,
      error: `一度に変換できる画像は最大 ${MAX_IMAGES} 枚までです。`,
    };
  }

  // 入力形式バリデーション（JPEG / PNG / WebP のみ）
  for (const f of limited) {
    const supported = await validateSupportedInput(f);
    if (!supported.ok) {
      return {
        ok: false,
        error: `未対応のファイルが含まれています（${f.name}）。入力は JPEG / PNG / WebP のみ対応です。`,
      };
    }
    if (f.size > MAX_FILE_BYTES) {
      return {
        ok: false,
        error: `ファイルサイズが大きすぎます（${f.name}）。1枚あたり${Math.round(
          MAX_FILE_BYTES / (1024 * 1024)
        )}MBまでにしてください。`,
      };
    }
  }

  try {
    const pdfDoc = await PDFDocument.create();

    for (const file of limited) {
      const bytes = new Uint8Array(await file.arrayBuffer());

      const isPng =
        file.type === "image/png" ||
        (bytes[0] === 0x89 &&
          bytes[1] === 0x50 &&
          bytes[2] === 0x4e &&
          bytes[3] === 0x47);

      const image = isPng
        ? await pdfDoc.embedPng(bytes)
        : await pdfDoc.embedJpg(bytes);

      const { width, height } = image.scale(1);
      if (width * height > MAX_PAGE_PIXELS) {
        return {
          ok: false,
          error: `画像の解像度が高すぎます（${file.name}）。長辺を小さくリサイズしてから再度お試しください。`,
        };
      }

      // 縦横比を維持したままページサイズを調整（余白なし）
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(image, {
        x: 0,
        y: 0,
        width,
        height,
      });
    }

    const pdfBytes = await pdfDoc.save();
    // pdfBytes は Uint8Array<ArrayBufferLike> なので、型安全な ArrayBuffer に切り出してから Blob 化する
    const buffer = pdfBytes.buffer.slice(0) as ArrayBuffer;
    const blob = new Blob([buffer], { type: "application/pdf" });
    const stamp = new Date()
      .toISOString()
      .replaceAll(":", "")
      .replaceAll("-", "")
      .slice(0, 15);
    const outName = `tekisuto-images-${stamp}.pdf`;
    const file = new File([blob], outName, {
      type: "application/pdf",
      lastModified: Date.now(),
    });

    return { ok: true, file };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "不明なエラー";
    return {
      ok: false,
      error: `PDF 生成に失敗しました（ブラウザのメモリ上限などの可能性があります）。: ${msg}`,
    };
  }
}

