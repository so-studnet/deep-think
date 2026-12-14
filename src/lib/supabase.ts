"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 同期用の Supabase クライアント。環境変数がなければ null（この端末だけに保存して動く）。
// URL と Publishable key は公開してよい値（読み書きできる範囲は RLS が決める）。

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  return client;
}
