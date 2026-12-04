"use client";

import { assignVoices } from "./domain/voices";
import type { Line } from "./domain/types";

// ブラウザの読み上げ（Web Speech API）。行ごとに発話を積み、最後の行が終わったら onEnd を呼ぶ。

export function speechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** 声の一覧。読み込みが遅いブラウザでは voiceschanged を待つ（最大 1 秒）。 */
export function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis;
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => {
      synth.removeEventListener("voiceschanged", done);
      resolve(synth.getVoices());
    };
    synth.addEventListener("voiceschanged", done);
    setTimeout(done, 1000);
  });
}

export async function speakLines(lines: readonly Line[], rate: number, onEnd: () => void) {
  const synth = window.speechSynthesis;
  synth.cancel();
  const voices = assignVoices(lines, await loadVoices());
  lines.forEach((line, i) => {
    const u = new SpeechSynthesisUtterance(line.text);
    const voice = voices.get(line.speaker ?? "") ?? null;
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-US";
    u.rate = rate;
    if (i === lines.length - 1) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    synth.speak(u);
  });
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}
