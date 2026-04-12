"use server";

import { nanoid } from "nanoid";
import { createServerSupabaseClient } from "@/lib/supabase";
import { headers, cookies } from "next/headers";

const SLUG_LENGTH = 10;
const SLUG_MAX_LENGTH = 64;
const MAX_USAGE = 3; // ★ 1日あたりの利用上限回数

export type CreateNoteResult =
  | { ok: true; path: string; url: string }
  | { ok: false; error: string };

/**
 * テキストを DB に保存し、共有用の短い URL を返す。
 */
export async function createNote(content: string): Promise<CreateNoteResult> {
  // --- 【回数制限の防衛線】Cookieによる書き込みカウント ---
  let currentCount = 0;
  try {
    const cookieStore = await cookies();
    const countStr = cookieStore.get("tekisuto_usage_count")?.value;
    if (countStr) {
      currentCount = parseInt(countStr, 10);
    }

    if (currentCount >= MAX_USAGE) {
      return {
        ok: false,
        error: `【制限】お試し利用の上限（1日${MAX_USAGE}回）に達しました。`,
      };
    }
  } catch (e) {
    // エラー時は無視して次へ
  }
  // --- 防衛線ここまで ---

  const trimmed = typeof content === "string" ? content.trim() : "";
  if (!trimmed) {
    return { ok: false, error: "テキストを入力してください。" };
  }

  const slug = nanoid(SLUG_LENGTH);
  if (slug.length > SLUG_MAX_LENGTH) {
    return { ok: false, error: "slug の生成に失敗しました。" };
  }

  const supabase = createServerSupabaseClient();
  const { error } = await supabase.from("burn_notes").insert({
    slug,
    content: trimmed,
  });

  if (error) {
    console.error("[createNote]", error);
    return {
      ok: false,
      error: "保存に失敗しました。しばらくして再試行してください。",
    };
  }

  // --- 【実績の記録】保存成功後、Cookieのカウントを1増やす ---
  try {
    const cookieStore = await cookies();
    cookieStore.set("tekisuto_usage_count", (currentCount + 1).toString(), {
      maxAge: 60 * 60 * 24, // 24時間で回数をリセット
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  } catch (e) {
    console.error("Cookie set error", e);
  }
  // --- 記録ここまで ---

  const path = `/v/${slug}`;
  let base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) {
    try {
      const h = await headers();
      const host = h.get("host");
      const proto = h.get("x-forwarded-proto") ?? "http";
      base = host ? `${proto}://${host}` : "";
    } catch {
      base = "";
    }
  }
  const url = base ? `${base}${path}` : path;

  return { ok: true, path, url };
}

export type GetAndBurnNoteResult =
  | { ok: true; content: string }
  | { ok: false; error: string };

/**
 * slug に一致する有効なノートを 1 件だけ取得し、同時に削除する（アトミック）。
 * 一度呼ばれたら同じ slug では二度と取得できない。
 */
export async function getAndBurnNote(
  slug: string,
): Promise<GetAndBurnNoteResult> {
  // ... 既存の getAndBurnNote の中身そのまま ...
  const s = typeof slug === "string" ? slug.trim() : "";
  if (!s || s.length < 6 || s.length > SLUG_MAX_LENGTH) {
    return { ok: false, error: "無効なリンクです。" };
  }

  const supabase = createServerSupabaseClient();
  const now = new Date().toISOString();

  const { data, error } = await supabase
    .from("burn_notes")
    .delete()
    .eq("slug", s)
    .gt("expires_at", now)
    .select("content")
    .maybeSingle();

  if (error) {
    console.error("[getAndBurnNote]", error);
    return { ok: false, error: "取得に失敗しました。" };
  }

  if (!data?.content) {
    return {
      ok: false,
      error: "このメッセージは既に消滅したか、期限切れです。",
    };
  }

  return { ok: true, content: data.content };
}
