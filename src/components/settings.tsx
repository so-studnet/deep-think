"use client";

import { useState } from "react";
import { QUESTIONS } from "@/content";
import { autoLevel, levelsIn, type LevelSetting } from "@/lib/domain/level";
import { update, updateSettings, useSaved, useSettings } from "@/lib/store";

export function SettingsView() {
  const settings = useSettings();
  const { attempts } = useSaved();
  const [confirmReset, setConfirmReset] = useState(false);
  const levels = levelsIn(QUESTIONS);
  const auto = autoLevel(QUESTIONS, attempts);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 pt-4 pb-6">
      <h1 className="text-lg font-semibold">設定</h1>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">レベル</h2>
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
        <p className="text-sm">自動では、直近 10 回の平均が 80% 以上になると次のレベルに上がります。</p>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">記録</h2>
        <p className="text-sm">解答 {attempts.length} 件（この端末のブラウザに保存）</p>
        <button
          type="button"
          onClick={() => {
            if (!confirmReset) return setConfirmReset(true);
            update(() => ({ attempts: [] }));
            setConfirmReset(false);
          }}
          className="h-11 self-start rounded-xl border-2 border-rose-400 px-4 text-sm"
        >
          {confirmReset ? "もう一度押すと全部消えます" : "記録をすべて消す"}
        </button>
      </section>
    </div>
  );
}
