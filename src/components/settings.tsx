"use client";

import { useState } from "react";
import { BUNDLED_PACKS } from "@/content";
import { autoLevel, levelsIn, type LevelSetting } from "@/lib/domain/level";
import { importPack, removePack } from "@/lib/domain/packs";
import { SyncPanel } from "./sync-panel";
import { update, updatePacks, updateSettings, usePacks, useQuestions, useSaved, useSettings } from "@/lib/store";

export function SettingsView() {
  const settings = useSettings();
  const { attempts } = useSaved();
  const QUESTIONS = useQuestions();
  const [confirmReset, setConfirmReset] = useState(false);
  const levels = levelsIn(QUESTIONS);
  const auto = autoLevel(QUESTIONS, attempts);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pt-4 pb-6">
      <h1 className="text-lg font-semibold">設定</h1>

      <SyncPanel />

      <PackManager />

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">レベル</h2>
        {levels.length === 0 ? (
          <p className="text-sm">パックを読み込むと選べます。</p>
        ) : (
          <div role="radiogroup" aria-label="レベル" className="flex flex-wrap gap-2">
            {(["auto", ...levels] as LevelSetting[]).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={settings.level === l}
                onClick={() => updateSettings((s) => ({ ...s, level: l }))}
                className={`h-11 rounded-xl border-2 px-4 text-sm ${settings.level === l ? "border-indigo-600 font-semibold" : "border-zinc-200 dark:border-zinc-800"}`}
              >
                {l === "auto" ? `自動（いま ${auto ?? "-"}）` : l}
              </button>
            ))}
          </div>
        )}
        <p className="text-sm">自動では、直近 10 回の平均が 80% 以上になると次のレベルに上がります。</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">記録</h2>
        <p className="text-sm">解答 {attempts.length} 件</p>
        <button
          type="button"
          onClick={() => {
            if (!confirmReset) return setConfirmReset(true);
            update(() => ({ attempts: [] }));
            setConfirmReset(false);
          }}
          className="h-11 self-start rounded-xl border-2 border-rose-400 px-4 text-sm"
        >
          {confirmReset ? "もう一度押すと全部消えます（同期中の端末からも消えます）" : "記録をすべて消す"}
        </button>
      </section>
    </div>
  );
}

type Message = { ok: boolean; text: string };

function PackManager() {
  const { packs } = usePacks();
  const [message, setMessage] = useState<Message | null>(null);
  const [pasted, setPasted] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const bundledIds = BUNDLED_PACKS.map((p) => p.id);

  const load = (json: string) => {
    let result: Message = { ok: false, text: "" };
    updatePacks((data) => {
      const r = importPack(data, json, bundledIds);
      if (!r.ok) {
        result = { ok: false, text: r.reason };
        return data;
      }
      const skipped = r.skippedIds.length
        ? ` 形式の正しくない ${r.skippedIds.length} 問は読み飛ばしました（${r.skippedIds.slice(0, 5).join(", ")}${r.skippedIds.length > 5 ? " ほか" : ""}）。`
        : "";
      result = {
        ok: true,
        text: `「${r.pack.title}」を${r.replaced ? "置き換え" : "読み込み"}ました（${r.pack.questions.length} 問）。${skipped}`,
      };
      return r.data;
    });
    setMessage(result);
  };

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">パック</h2>
      <p className="text-sm">
        問題のパック（JSON ファイル）を読み込みます。同じ id のパックは新しいものに置き換わります。この端末に保存され、ログイン中は他の端末にも同期されます。
      </p>

      <label className="flex h-12 cursor-pointer items-center justify-center rounded-xl bg-indigo-600 font-semibold text-white">
        ファイルを選んで読み込む
        <input
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) load(await file.text());
          }}
        />
      </label>

      <details className="text-sm">
        <summary className="cursor-pointer">JSON を貼り付けて読み込む</summary>
        <div className="mt-2 flex flex-col gap-2">
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={4}
            spellCheck={false}
            className="rounded-xl border-2 border-zinc-200 bg-transparent p-2 font-mono text-xs dark:border-zinc-800"
            aria-label="パックの JSON"
          />
          <button
            type="button"
            disabled={!pasted.trim()}
            onClick={() => {
              load(pasted);
              setPasted("");
            }}
            className="h-10 self-start rounded-xl border-2 border-zinc-200 px-4 disabled:opacity-40 dark:border-zinc-800"
          >
            読み込む
          </button>
        </div>
      </details>

      {message && (
        <p role="status" className={`rounded-xl p-3 text-sm ${message.ok ? "bg-emerald-50 dark:bg-emerald-950" : "bg-rose-50 dark:bg-rose-950"}`}>
          {message.text}
        </p>
      )}

      <ul className="flex flex-col gap-2 text-sm">
        {BUNDLED_PACKS.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <span className="flex-1">{p.title}<span className="ml-2 text-xs">{p.questions.length} 問・同梱</span></span>
          </li>
        ))}
        {packs.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800">
            <span className="flex-1">{p.title}<span className="ml-2 text-xs">{p.questions.length} 問</span></span>
            <button
              type="button"
              onClick={() => {
                if (confirmId !== p.id) return setConfirmId(p.id);
                updatePacks((d) => removePack(d, p.id));
                setConfirmId(null);
              }}
              className="h-9 rounded-lg border-2 border-rose-400 px-3 text-xs"
            >
              {confirmId === p.id ? "もう一度押すと削除" : "削除"}
            </button>
          </li>
        ))}
        {packs.length === 0 && BUNDLED_PACKS.length === 0 && <li>まだパックがありません。</li>}
      </ul>
    </section>
  );
}
