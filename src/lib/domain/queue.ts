import { comprehensionScore } from "./grading";
import type { Attempt, Question } from "./types";

// 次に出す問題を選ぶ。
// 1. まだ解いていない問題
// 2. 直近の解答が不正解・自己評価が "missed" / "partial" の問題（古い順）
// 3. それ以外で最後に解いたのが一番古い問題
// 直前に解いた問題（excludeId）は、ほかに候補があれば出さない。

export function lastAttempts(attempts: readonly Attempt[]): Map<string, Attempt> {
  const map = new Map<string, Attempt>();
  for (const a of attempts) {
    const prev = map.get(a.questionId);
    if (!prev || prev.answeredAt <= a.answeredAt) map.set(a.questionId, a);
  }
  return map;
}

/** 1 回の解答の点数（0〜1）。採点も自己評価もなければ null。 */
export function attemptScore(a: Attempt): number | null {
  if (a.kind === "choice") return a.correct ? 1 : 0;
  if (a.grading) return comprehensionScore(a.grading);
  if (a.selfCheck) return { good: 1, partial: 0.5, missed: 0 }[a.selfCheck];
  return null;
}

export const REVIEW_BELOW = 0.8;

export function needsReview(a: Attempt): boolean {
  const s = attemptScore(a);
  return s !== null && s < REVIEW_BELOW;
}

export function pickNext(
  questions: readonly Question[],
  attempts: readonly Attempt[],
  excludeId?: string,
): Question | null {
  const pool = questions.length > 1 ? questions.filter((q) => q.id !== excludeId) : questions;
  if (pool.length === 0) return null;
  const last = lastAttempts(attempts);

  const fresh = pool.find((q) => !last.has(q.id));
  if (fresh) return fresh;

  const byOldest = [...pool].sort((a, b) =>
    last.get(a.id)!.answeredAt.localeCompare(last.get(b.id)!.answeredAt),
  );
  return byOldest.find((q) => needsReview(last.get(q.id)!)) ?? byOldest[0];
}
