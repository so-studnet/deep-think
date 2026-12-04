import type { Line } from "./types";

// 読み上げの声の割り当て。話し手ごとに別の英語の声を使う。

export type VoiceLike = { name: string; lang: string; localService?: boolean };

/** 登場順の話し手の一覧。 */
export function speakersOf(lines: readonly Line[]): string[] {
  const out: string[] = [];
  for (const l of lines) if (l.speaker && !out.includes(l.speaker)) out.push(l.speaker);
  return out;
}

/** 英語の声を良さそうな順に並べる（en-US → en-GB → その他の en、名前に Natural/Premium/Enhanced があれば優先）。 */
export function rankEnglishVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  const score = (v: V) => {
    const lang = v.lang.toLowerCase().replace("_", "-");
    let s = lang === "en-us" ? 30 : lang === "en-gb" ? 20 : 10;
    if (/natural|premium|enhanced|neural/i.test(v.name)) s += 5;
    return s;
  };
  return voices
    .filter((v) => v.lang.toLowerCase().startsWith("en"))
    .map((v, i) => ({ v, i, s: score(v) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.v);
}

/** 話し手 → 声。声が足りなければ使い回す。話し手なしの行は "" で引く。 */
export function assignVoices<V extends VoiceLike>(
  lines: readonly Line[],
  voices: readonly V[],
): Map<string, V | null> {
  const ranked = rankEnglishVoices(voices);
  const map = new Map<string, V | null>();
  const speakers = speakersOf(lines);
  map.set("", ranked[0] ?? null);
  speakers.forEach((s, i) => map.set(s, ranked.length ? ranked[i % ranked.length] : null));
  return map;
}
