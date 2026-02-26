import { getAndBurnNote } from "@/app/actions";

type Props = { params: Promise<{ slug: string }> };

export default async function ViewNotePage({ params }: Props) {
  const { slug } = await params;
  const result = await getAndBurnNote(slug);

  return (
    <main className="min-h-screen p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-3xl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 md:gap-6">
          <div className="md:col-span-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm md:p-6">
            {result.ok ? (
              <>
                <p className="mb-3 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  メッセージ（1回限り表示）
                </p>
                <pre className="whitespace-pre-wrap break-words font-sans text-sm text-[var(--text)]">
                  {result.content}
                </pre>
              </>
            ) : (
              <>
                <p className="mb-2 text-sm font-medium text-[var(--text)]">
                  このメッセージは既に消滅したか、期限切れです。
                </p>
                <p className="text-xs text-[var(--muted)]">
                  同じURLを再読み込みしても表示されません。
                </p>
              </>
            )}
            <p className="mt-6">
              <a
                href="/"
                className="text-sm text-[var(--muted)] underline hover:text-[var(--text)]"
              >
                ← 新しく共有する
              </a>
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
