import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "tekisuto 画像変換ガイド",
};

export default function GuidePage() {
  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-1">
          <h1 className="text-lg font-semibold text-[var(--text)]">画像変換ガイド</h1>
          <p className="text-xs text-[var(--muted)]">
            このページは、tekisuto の「画像リサイズ＆変換ツール」で保証している入出力と挙動のまとめです。
          </p>
        </header>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5">
          <h2 className="mb-2 text-sm font-medium text-[var(--text)]">対応している入力</h2>
          <p className="mb-3 text-xs text-[var(--muted)]">
            「ブラウザ内だけで確実に変換できる」ことを優先し、入力は次の形式に限定しています。
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text)]">
            <li>JPEG（.jpg / .jpeg）</li>
            <li>PNG（.png）</li>
            <li>WebP（.webp）</li>
          </ul>
          <p className="mt-3 text-xs text-[var(--muted)]">
            拡張子だけでなくファイル先頭バイト（シグネチャ）も確認し、壊れたファイルや紛らわしい拡張子は自動的に除外します。
          </p>
        </section>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5">
          <h2 className="mb-2 text-sm font-medium text-[var(--text)]">出力できる形式</h2>
          <p className="mb-3 text-xs text-[var(--muted)]">
            対応入力（JPEG / PNG / WebP）は、次のいずれの形式にも変換できます。
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text)]">
            <li>WebP</li>
            <li>PNG</li>
            <li>JPG</li>
          </ul>
          <p className="mt-3 text-xs text-[var(--muted)]">
            変換後はブラウザ内で生成されたファイルとして扱われ、個別保存または ZIP にまとめてダウンロードできます。
          </p>
        </section>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 space-y-3">
          <h2 className="text-sm font-medium text-[var(--text)]">非対応の入力</h2>
          <p className="text-xs text-[var(--muted)]">
            次のファイルはアップロードされても自動的に除外され、「未対応のファイルを除外しました」というメッセージで通知されます。
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text)]">
            <li>PDF</li>
            <li>HEIC / HEIF</li>
            <li>GIF（特にアニメーション GIF）</li>
            <li>SVG</li>
            <li>AVIF など、ブラウザ/環境によってデコード可否が分かれる形式</li>
            <li>壊れている画像ファイル</li>
          </ul>
        </section>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 space-y-3">
          <h2 className="text-sm font-medium text-[var(--text)]">スライダーの意味</h2>
          <div className="space-y-2 text-sm text-[var(--text)]">
            <div>
              <p className="font-medium">長辺（最大辺）</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                出力画像の長い方の辺を、この値（px）以下に収めます。横長なら横幅、縦長なら高さが対象です。
              </p>
            </div>
            <div>
              <p className="font-medium">Quality</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                主に JPG / WebP の画質と容量に効きます。低いほど軽いが劣化しやすく、高いほど綺麗だが重くなります（PNG では効果が小さいことがあります）。
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 md:p-5 space-y-3">
          <h2 className="text-sm font-medium text-[var(--text)]">ZIP での一括保存</h2>
          <p className="text-xs text-[var(--muted)]">
            すべてのファイルが「完了」または「失敗」状態になると、メイン画面下部に「ZIPを保存」ボタンが表示されます。
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--text)]">
            <li>クリックするとブラウザ内で ZIP を生成します（サーバーには送信しません）。</li>
            <li>生成中は進捗バーが表示されます。</li>
          </ul>
        </section>

        <footer className="pt-2 text-xs text-[var(--muted)]">
          <a href="/" className="underline hover:text-[var(--text)]">
            ← 画像リサイズ＆変換ツールに戻る
          </a>
        </footer>
      </div>
    </main>
  );
}

