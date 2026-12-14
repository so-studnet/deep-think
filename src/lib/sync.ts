"use client";

import { useSyncExternalStore } from "react";
import { parseSaved } from "./domain/saved";
import { hashOf, planAttempts, planKv } from "./domain/sync";
import type { Attempt } from "./domain/types";
import { onLocalChange, syncStores } from "./store";
import { getSupabase } from "./supabase";

// 端末間の同期。この端末の保存が正本で、ログイン中は変更のたびに（少し待って）サーバーと突き合わせる。
// 何を送り・受け取るかは domain/sync.ts の純粋関数が決める。

const META_KEY = "deep-think:sync:v1";
const KV_KEYS = ["settings", "packs", "clip-adjust"] as const;
type KvKey = (typeof KV_KEYS)[number];
const EPOCH = "1970-01-01T00:00:00.000Z";

type Meta = {
  userId: string | null;
  /** 前回の同期で一致していた記録のハッシュ */
  attempts: Record<string, string>;
  kv: Partial<Record<KvKey, string>>;
  /** この端末で値を変えた時刻 */
  changedAt: Partial<Record<KvKey, string>>;
};

const EMPTY_META: Meta = { userId: null, attempts: {}, kv: {}, changedAt: {} };

function readMeta(): Meta {
  try {
    const v = JSON.parse(localStorage.getItem(META_KEY) ?? "null");
    if (v && typeof v === "object") return { ...EMPTY_META, ...v };
  } catch {}
  return EMPTY_META;
}
const writeMeta = (m: Meta) => localStorage.setItem(META_KEY, JSON.stringify(m));

export type SyncState =
  | { status: "off" } // Supabase が設定されていない
  | { status: "signed-out" }
  | { status: "syncing"; email: string; lastSyncedAt: string | null }
  | { status: "synced"; email: string; lastSyncedAt: string }
  | { status: "error"; email: string; lastSyncedAt: string | null; message: string };

const OFF: SyncState = { status: "off" };
let state: SyncState = OFF;
const listeners = new Set<() => void>();
const setState = (s: SyncState) => {
  state = s;
  listeners.forEach((l) => l());
};

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => OFF,
  );
}

let email: string | null = null;
let userId: string | null = null;
let lastSyncedAt: string | null = null;
let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const PAGE = 1000;

async function fetchAllAttempts(): Promise<Attempt[]> {
  const sb = getSupabase()!;
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb
      .from("dt_attempts")
      .select("data")
      .order("answered_at")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data.map((r) => r.data));
    if (data.length < PAGE) break;
  }
  return parseSaved(JSON.stringify({ attempts: rows })).attempts;
}

async function syncOnce(): Promise<void> {
  const sb = getSupabase();
  if (!sb || !userId || !email) return;
  setState({ status: "syncing", email, lastSyncedAt });
  try {
    let meta = readMeta();
    if (meta.userId !== userId) meta = { ...EMPTY_META, userId, changedAt: meta.changedAt }; // 別のユーザーなら基準を作り直す

    // 解答の記録
    const server = await fetchAllAttempts();
    // 読んでから書き戻すまでの間に await を挟まない（その間にこの端末で解いた記録を消さないため）
    const plan = planAttempts(syncStores.saved.read().attempts, server, meta.attempts);
    syncStores.saved.replace({ attempts: plan.merged });
    for (let i = 0; i < plan.upsert.length; i += 500) {
      const rows = plan.upsert.slice(i, i + 500).map((a) => ({ id: a.id, question_id: a.questionId, answered_at: a.answeredAt, data: a }));
      const { error } = await sb.from("dt_attempts").upsert(rows, { onConflict: "user_id,id" });
      if (error) throw error;
    }
    for (let i = 0; i < plan.remove.length; i += 200) {
      const { error } = await sb.from("dt_attempts").delete().in("id", plan.remove.slice(i, i + 200));
      if (error) throw error;
    }
    meta.attempts = plan.base;

    // 設定・パック・区間の調整
    const { data: kvRows, error } = await sb.from("dt_kv").select("key, data, changed_at");
    if (error) throw error;
    for (const key of KV_KEYS) {
      const store = syncStores.kv[key];
      const row = kvRows.find((r) => r.key === key);
      const local = { value: store.read() as unknown, at: meta.changedAt[key] ?? EPOCH };
      const p = planKv(local, row ? { value: row.data as unknown, at: new Date(row.changed_at).toISOString() } : null, meta.kv[key]);
      if (p.push) {
        const { error: e } = await sb
          .from("dt_kv")
          .upsert({ key, data: p.value, changed_at: local.at === EPOCH ? new Date().toISOString() : local.at }, { onConflict: "user_id,key" });
        if (e) throw e;
      } else if (hashOf(p.value) !== hashOf(local.value)) {
        store.replace(p.value);
      }
      meta.kv[key] = hashOf(store.read());
    }

    writeMeta(meta);
    lastSyncedAt = new Date().toISOString();
    setState({ status: "synced", email, lastSyncedAt });
  } catch (e) {
    const message = navigator.onLine ? (e instanceof Error ? e.message : String(e)) : "オフラインです";
    setState({ status: "error", email, lastSyncedAt, message });
  }
}

/** 同期する。実行中なら終わったあとにもう一度。 */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
    running = null;
  })();
  return running;
}

const schedule = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 1500);
};

let started = false;

/** アプリの起動時に 1 回呼ぶ。 */
export function startSync(): void {
  if (started) return;
  started = true;
  const sb = getSupabase();
  if (!sb) return;
  setState({ status: "signed-out" });

  // この端末での変更の時刻を残し、ログイン中なら同期を予約する
  onLocalChange((storageKey) => {
    const key = KV_KEYS.find((k) => syncStores.kv[k].key === storageKey);
    if (key) {
      const meta = readMeta();
      writeMeta({ ...meta, changedAt: { ...meta.changedAt, [key]: new Date().toISOString() } });
    }
    if (userId) schedule();
  });

  sb.auth.onAuthStateChange((_event, session) => {
    const u = session?.user ?? null;
    const changed = u?.id !== userId;
    userId = u?.id ?? null;
    email = u?.email ?? null;
    if (!u) return setState({ status: "signed-out" });
    // コールバックの中で Supabase を呼ぶと詰まることがあるので、外に出してから同期する
    if (changed) setTimeout(() => void syncNow(), 0);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && userId) void syncNow();
  });
  window.addEventListener("online", () => userId && void syncNow());
}

const AUTH_ERRORS: Record<string, string> = {
  "Invalid login credentials": "メールアドレスかパスワードが違います",
  "Email not confirmed": "メールアドレスの確認が済んでいません",
};

export async function signIn(mail: string, password: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return "同期が設定されていません";
  const { error } = await sb.auth.signInWithPassword({ email: mail, password });
  if (!error) return null;
  return AUTH_ERRORS[error.message] ?? (navigator.onLine ? `ログインできませんでした（${error.message}）` : "オフラインです");
}

/** ログアウト。この端末の記録は残す。 */
export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut();
}
