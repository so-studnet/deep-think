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

export function needsReview(a: Attempt): boolean {
  if (a.kind === "choice") return !a.correct;
  return a.selfCheck === "missed" || a.selfCheck === "partial";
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
