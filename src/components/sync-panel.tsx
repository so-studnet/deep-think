"use client";

import { useState } from "react";
import { signIn, signOut, syncNow, useSyncState } from "@/lib/sync";
import { useNowMinute } from "@/lib/use-now";

function ago(iso: string, now: number | null): string {
  if (now === null) return "";
  const min = Math.floor((now - Date.parse(iso)) / 60000);
  if (min < 1) return "たった今";
  if (min < 60) return `${min} 分前`;
  return new Date(iso).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function SyncPanel() {
  const s = useSyncState();
  const now = useNowMinute();
  const [mail, setMail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (s.status === "off") {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">同期</h2>
        <p className="text-sm">同期は設定されていません。記録はこの端末のブラウザだけに保存されます。</p>
      </section>
    );
  }

  if (s.status === "signed-out") {
    return (
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">同期</h2>
        <p className="text-sm">ログインすると、解答の記録・設定・読み込んだパックが端末間で同期されます。ログインしなくてもこの端末だけで使えます。</p>
        <form
          className="flex flex-col gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(await signIn(mail.trim(), password));
            setBusy(false);
            setPassword("");
          }}
        >
          <input
            type="email"
            autoComplete="email"
            required
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            placeholder="メールアドレス"
            className="h-12 rounded-xl border-2 border-zinc-200 bg-transparent px-3 text-base dark:border-zinc-800"
          />
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="パスワード"
            className="h-12 rounded-xl border-2 border-zinc-200 bg-transparent px-3 text-base dark:border-zinc-800"
          />
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm dark:bg-rose-950">{error}</p>}
          <button type="submit" disabled={busy} className="h-12 rounded-xl bg-indigo-600 font-semibold text-white disabled:opacity-50">
            {busy ? "ログイン中…" : "ログイン"}
          </button>
        </form>
      </section>
    );
  }

  const label =
    s.status === "syncing"
      ? "同期中…"
      : s.status === "synced"
        ? `同期済み（${ago(s.lastSyncedAt, now)}）`
        : `同期できませんでした：${s.message}`;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">同期</h2>
      <p className="text-sm">
        {s.email} でログイン中
        <br />
        <span role={s.status === "error" ? "alert" : undefined}>{label}</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={s.status === "syncing"}
          className="h-11 rounded-xl border-2 border-zinc-200 px-4 text-sm disabled:opacity-50 dark:border-zinc-800"
        >
          今すぐ同期
        </button>
        <button type="button" onClick={() => void signOut()} className="h-11 rounded-xl border-2 border-zinc-200 px-4 text-sm dark:border-zinc-800">
          ログアウト
        </button>
      </div>
      <p className="text-xs">ログアウトしても、この端末の記録は消えません。</p>
    </section>
  );
}
