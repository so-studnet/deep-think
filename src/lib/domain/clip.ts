import type { Source } from "./types";

// 再生区間の調整。パックの区間が頭切れ・尻切れのとき、端末で少しずつずらせる。

export const ADJUST_KEY = "deep-think:clip-adjust:v1";

/** 問題 id → 区間の開始・終了のずれ（秒）。 */
export type ClipAdjust = Record<string, { start: number; end: number }>;

export const NO_ADJUST: ClipAdjust = {};

const MAX_SHIFT = 30;
const clampShift = (n: number) => Math.max(-MAX_SHIFT, Math.min(MAX_SHIFT, Math.round(n * 10) / 10));

export function parseAdjust(raw: string | null): ClipAdjust {
  if (!raw) return NO_ADJUST;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const out: ClipAdjust = {};
    for (const [id, a] of Object.entries(v)) {
      const { start, end } = (a ?? {}) as Record<string, unknown>;
      if (typeof start === "number" && typeof end === "number" && Number.isFinite(start) && Number.isFinite(end)) {
        out[id] = { start: clampShift(start), end: clampShift(end) };
      }
    }
    return out;
  } catch {
    return NO_ADJUST;
  }
}

/** ずれを足した区間。開始は 0 未満にせず、終了は開始より 1 秒以上あとにする。 */
export function adjustedRange(source: Source, shift?: { start: number; end: number }): { start: number; end: number } | null {
  if (source.kind === "text") return null;
  const start = Math.max(0, source.start + (shift?.start ?? 0));
  const end = Math.max(start + 1, source.end + (shift?.end ?? 0));
  return { start, end };
}

export function nudge(
  adj: ClipAdjust,
  id: string,
  edge: "start" | "end",
  delta: number,
): ClipAdjust {
  const cur = adj[id] ?? { start: 0, end: 0 };
  const next = { ...cur, [edge]: clampShift(cur[edge] + delta) };
  const rest = { ...adj };
  delete rest[id];
  return next.start === 0 && next.end === 0 ? rest : { ...rest, [id]: next };
}

/** 秒を m:ss.s で表示する。 */
export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}`;
}
