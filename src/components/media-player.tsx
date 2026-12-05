"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { adjustedRange, formatTime } from "@/lib/domain/clip";
import { RATES } from "@/lib/domain/settings";
import type { Passage, Source } from "@/lib/domain/types";
import { loadYouTubeApi, type YTPlayer } from "@/lib/youtube";
import { Player as SpeechPlayer } from "./player";

// 素材を区間だけ再生する。YouTube は埋め込みプレーヤー、本は LibriVox などの音声、本文だけなら読み上げ。

export type MediaHandle = {
  /** 区間の一部（文ごとの聞き直しなど）を再生する */
  playRange(start: number, end: number): void;
};

type Range = { start: number; end: number };
type Shift = { start: number; end: number };

/** 再生と区間の終わりでの停止。YouTube と audio で共通の部分。 */
type Engine = {
  ready: boolean;
  error: string | null;
  play(r: Range, rate: number): void;
  stop(): void;
  current(): number;
};

const POLL_MS = 100;

function useStopAt(engine: Pick<Engine, "current" | "stop">) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [playing, setPlaying] = useState(false);
  const clear = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);
  return {
    playing,
    begin(end: number) {
      clear();
      setPlaying(true);
      timer.current = setInterval(() => {
        if (engine.current() >= end) {
          engine.stop();
          clear();
          setPlaying(false);
        }
      }, POLL_MS);
    },
    end() {
      clear();
      setPlaying(false);
    },
  };
}

function useYouTube(videoId: string, box: React.RefObject<HTMLDivElement | null>, initial: Range): Engine {
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    const holder = document.createElement("div");
    box.current?.appendChild(holder);
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        player.current = new YT.Player(holder, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            start: Math.floor(initial.start),
            playsinline: 1,
            rel: 0,
            controls: 1,
            cc_load_policy: 0, // 字幕を出さない（答えが見えてしまうため）
            iv_load_policy: 3,
          },
          events: {
            onReady: (e) => {
              e.target.unloadModule?.("captions");
              if (!cancelled) setReady(true);
            },
          },
        });
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      holder.remove();
      setReady(false);
    };
    // 動画が変わったときだけ作り直す
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  return {
    ready,
    error,
    play(r, rate) {
      const p = player.current;
      if (!p) return;
      p.setPlaybackRate(rate);
      p.seekTo(r.start, true);
      p.playVideo();
    },
    stop() {
      player.current?.pauseVideo();
    },
    current() {
      return player.current?.getCurrentTime() ?? 0;
    },
  };
}

function useAudio(audio: React.RefObject<HTMLAudioElement | null>): Engine {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onReady = () => setReady(true);
    const onError = () => setError("音声を読み込めませんでした。電波の状態を確かめてください。");
    a.addEventListener("loadedmetadata", onReady);
    a.addEventListener("error", onError);
    if (a.readyState >= 1) queueMicrotask(onReady); // 読み込み済みならイベントは来ない
    return () => {
      a.removeEventListener("loadedmetadata", onReady);
      a.removeEventListener("error", onError);
    };
  }, [audio]);
  return {
    ready,
    error,
    play(r, rate) {
      const a = audio.current;
      if (!a) return;
      void startAudio(a, r.start, rate).catch(() => setError("再生できませんでした。もう一度押してください。"));
    },
    stop() {
      audio.current?.pause();
    },
    current() {
      return audio.current?.currentTime ?? 0;
    },
  };
}

/** audio 要素を指定の位置・速度で再生する。 */
function startAudio(a: HTMLAudioElement, at: number, rate: number): Promise<void> {
  a.currentTime = at;
  a.playbackRate = rate;
  return a.play();
}

export function MediaPlayer({
  passage,
  rate,
  onRate,
  shift,
  onNudge,
  onReset,
  ref,
}: {
  passage: Passage;
  rate: number;
  onRate: (r: number) => void;
  shift?: Shift;
  onNudge: (edge: "start" | "end", delta: number) => void;
  onReset: () => void;
  ref?: Ref<MediaHandle>;
}) {
  const { source } = passage;
  if (source.kind === "text") {
    return <SpeechPlayer lines={passage.lines} rate={rate} onRate={onRate} />;
  }
  return (
    <ClipPlayer
      key={source.kind === "youtube" ? source.videoId : source.url}
      passage={passage}
      rate={rate}
      onRate={onRate}
      shift={shift}
      onNudge={onNudge}
      onReset={onReset}
      ref={ref}
    />
  );
}

function ClipPlayer({
  passage,
  rate,
  onRate,
  shift,
  onNudge,
  onReset,
  ref,
}: {
  passage: Passage;
  rate: number;
  onRate: (r: number) => void;
  shift?: Shift;
  onNudge: (edge: "start" | "end", delta: number) => void;
  onReset: () => void;
  ref?: Ref<MediaHandle>;
}) {
  const source = passage.source as Exclude<Source, { kind: "text" }>;
  const range = adjustedRange(source, shift)!;
  const box = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const yt = useYouTube(source.kind === "youtube" ? source.videoId : "", box, range);
  const au = useAudio(audio);
  const engine = source.kind === "youtube" ? yt : au;
  const stopper = useStopAt(engine);
  const [plays, setPlays] = useState(0);

  const playRange = (r: Range) => {
    engine.play(r, rate);
    stopper.begin(r.end);
  };

  useImperativeHandle(ref, () => ({ playRange: (start, end) => playRange({ start, end }) }));

  const toggle = () => {
    if (stopper.playing) {
      engine.stop();
      stopper.end();
      return;
    }
    setPlays((n) => n + 1);
    playRange(range);
  };

  return (
    <div className="flex flex-col gap-3">
      {source.kind === "youtube" ? (
        <div ref={box} className="aspect-video w-full overflow-hidden rounded-2xl bg-black [&>iframe]:h-full [&>iframe]:w-full" />
      ) : (
        <audio ref={audio} src={source.url} preload="metadata" />
      )}
      {engine.error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm dark:bg-rose-950">{engine.error}</p>}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggle}
          disabled={!engine.ready}
          className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 text-lg font-semibold text-white active:bg-indigo-700 disabled:opacity-50"
        >
          <span aria-hidden>{stopper.playing ? "■" : "▶"}</span>
          {!engine.ready ? "読み込み中…" : stopper.playing ? "停止" : plays === 0 ? "聞く" : "もう一度聞く"}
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
      <details className="text-sm">
        <summary className="cursor-pointer">
          区間 {formatTime(range.start)}〜{formatTime(range.end)}（{Math.round(range.end - range.start)} 秒）
          {shift && <span className="ml-1">・調整済み</span>}
        </summary>
        <div className="mt-2 flex flex-col gap-2">
          <p>頭が切れる・余計な部分が入るときに、0.5 秒ずつずらせます（この端末に保存）。</p>
          {(["start", "end"] as const).map((edge) => (
            <div key={edge} className="flex items-center gap-2">
              <span className="w-10">{edge === "start" ? "開始" : "終了"}</span>
              <button type="button" onClick={() => onNudge(edge, -0.5)} className="h-10 w-16 rounded-lg border-2 border-zinc-200 dark:border-zinc-800">−0.5</button>
              <button type="button" onClick={() => onNudge(edge, 0.5)} className="h-10 w-16 rounded-lg border-2 border-zinc-200 dark:border-zinc-800">+0.5</button>
              <span className="tabular-nums">{formatTime(range[edge])}</span>
            </div>
          ))}
          {shift && (
            <button type="button" onClick={onReset} className="self-start underline underline-offset-4">
              元に戻す
            </button>
          )}
        </div>
      </details>
    </div>
  );
}
