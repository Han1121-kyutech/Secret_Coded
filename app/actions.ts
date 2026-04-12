"use server";

import { nanoid } from "nanoid";
import { createServerSupabaseClient } from "@/lib/supabase";
import { headers, cookies } from "next/headers"; // ← cookiesを追加

const SLUG_LENGTH = 10;
const SLUG_MAX_LENGTH = 64;

export type CreateNoteResult =
  | { ok: true; path: string; url: string }
  | { ok: false; error: string };

/**
 * テキストを DB に保存し、共有用の短い URL を返す。
 */
export async function createNote(content: string): Promise<CreateNoteResult> {
  // --- 【鉄壁の防衛線 v2】CookieとRefererの二重検閲 ---
  try {
    const cookieStore = await cookies();
    const isDemoCookie = cookieStore.get("demo_mode")?.value === "true";

    const h = await headers();
    const referer = h.get("referer") || "";

    // Cookieがデモモード、またはURLがデモモードなら強制遮断
    if (isDemoCookie || referer.includes("demo=true")) {
      return {
        ok: false,
        error: "【DEMO MODE】現在データの保存は制限されています。",
      };
    }
  } catch (e) {
    // ヘッダー取得エラー時はログを残さず無視（正常な処理へ移行）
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
