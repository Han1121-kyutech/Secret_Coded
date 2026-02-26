-- Supabase schema for burn-after-reading text share tool
-- 「1回だけ閲覧 + 24時間で自動削除」の使い捨てテキストを保存するためのテーブル定義
-- 実際の INSERT / DELETE RETURNING は Next.js の Server Actions 内で
-- service_role キーを用いて行う前提。

-----------------------------
-- 1. テーブル定義
-----------------------------

create table if not exists public.burn_notes (
  -- 内部用ID（主キー）
  id bigserial primary key,

  -- 公開URL用の短い識別子（例: aB3x9Z）
  slug text not null unique,

  -- テキスト本体（XSS対策はアプリケーション側でエスケープ/サニタイズ）
  content text not null,

  -- 作成日時（UTC）
  created_at timestamptz not null default timezone('utc', now()),

  -- 期限（デフォルト 24 時間後）
  expires_at timestamptz not null
    default (timezone('utc', now()) + interval '24 hours'),

  -- slug の長さを最低限チェック
  constraint burn_notes_slug_length check (char_length(slug) between 6 and 64)
);

-- 期限切れ削除バッチ向けのインデックス
create index if not exists burn_notes_expires_at_idx
  on public.burn_notes (expires_at);


-----------------------------
-- 2. 権限と RLS 設定
-----------------------------

-- RLS を有効化
alter table public.burn_notes enable row level security;

-- デフォルト権限を絞る（ブラウザから anon キーで触らせない）
revoke all on table public.burn_notes from public, anon, authenticated;

-- アプリケーションからのアクセスは、Next.js Server Actions で
-- service_role キーを使ってサーバー側からのみ行う。
-- service_role は RLS をバイパスするため、anon / authenticated 用の
-- RLS ポリシーは定義しない（必要になれば別途追加）。


-----------------------------
-- 3. 運用方針（アーキテクチャ）
-----------------------------

-- 1. 作成（INSERT）
--    - Next.js の Server Action 内で、service_role キーを用いた Supabase クライアントから
--      insert into public.burn_notes (slug, content) values (...);
--    - フロントエンドは Server Action を呼び出すだけで、DB には直接触れない。
--
-- 2. 閲覧 & 消費（DELETE RETURNING）
--    - Next.js の Server Action 内で、以下のようなクエリを実行:
--        delete from public.burn_notes
--        where slug = $1
--          and expires_at > timezone('utc', now())
--        returning content;
--    - これにより「取得と削除」がアトミックに行われ、レースコンディションを防ぐ。
--    - 返ってきた content をそのままユーザーに返し、再度同じ URL にアクセスしても
--      データは既に存在しない。
--
-- 3. 期限切れデータのクリーンアップ
--    - Supabase のスケジューラ（cron）やバッチから、定期的に
--        delete from public.burn_notes where expires_at <= timezone('utc', now());
--      を実行し、24時間を過ぎたノートを物理削除する。

