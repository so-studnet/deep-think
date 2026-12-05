"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { speakLines, speechSupported, stopSpeaking } from "@/lib/speech";
import { RATES } from "@/lib/domain/settings";
import type { Line } from "@/lib/domain/types";

const noopSubscribe = () => () => {};

export function Player({
  lines,
  rate,
  onRate,
}: {
  lines: readonly Line[];
  rate: number;
  onRate: (r: number) => void;
}) {
  // サーバー側では対応している前提で描き、ブラウザで確かめる
  const supported = useSyncExternalStore(noopSubscribe, speechSupported, () => true);
  const [playing, setPlaying] = useState(false);
  const [plays, setPlays] = useState(0);

  // 画面を離れたら止める
  useEffect(() => () => stopSpeaking(), []);

  if (!supported) {
    return <p className="text-sm">このブラウザは読み上げに対応していません。本文を表示して読んでください。</p>;
  }

  const toggle = () => {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    setPlays((n) => n + 1);
    void speakLines(lines, rate, () => setPlaying(false));
  };

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-lg font-semibold text-white active:bg-indigo-700"
      >
        <span aria-hidden>{playing ? "■" : "▶"}</span>
        {playing ? "停止" : plays === 0 ? "聞く" : "もう一度聞く"}
      </button>
      <div role="group" aria-label="再生速度" className="flex overflow-hidden rounded-xl border border-zinc-300 dark:border-zinc-700">
        {RATES.map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={rate === r}
            onClick={() => onRate(r)}
            className={`h-14 w-12 text-sm ${rate === r ? "bg-zinc-200 font-semibold dark:bg-zinc-700" : ""}`}
          >
            {r}x
          </button>
        ))}
      </div>
    </div>
  );
}
