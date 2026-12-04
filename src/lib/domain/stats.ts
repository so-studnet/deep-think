import type { Attempt } from "./types";

/** ローカル日付（YYYY-MM-DD）。offsetMinutes は Date#getTimezoneOffset と同じ向き。 */
export function localDay(iso: string, offsetMinutes: number): string {
  const t = Date.parse(iso) - offsetMinutes * 60_000;
  return new Date(t).toISOString().slice(0, 10);
}

export type TodayStats = { answered: number; choiceCorrect: number; choiceTotal: number };

export function todayStats(
  attempts: readonly Attempt[],
  nowIso: string,
  offsetMinutes: number,
): TodayStats {
  const today = localDay(nowIso, offsetMinutes);
  const s: TodayStats = { answered: 0, choiceCorrect: 0, choiceTotal: 0 };
  for (const a of attempts) {
    if (localDay(a.answeredAt, offsetMinutes) !== today) continue;
    s.answered++;
    if (a.kind === "choice") {
      s.choiceTotal++;
      if (a.correct) s.choiceCorrect++;
    }
  }
  return s;
}
