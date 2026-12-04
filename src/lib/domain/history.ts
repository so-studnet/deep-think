import { attemptScore } from "./queue";
import type { Attempt, Question } from "./types";

// 履歴画面の集計。

export type KindKey = "summary" | "paraphrase" | "gist" | "intent" | "vocab" | "next";

export function kindKey(q: Question): KindKey {
  return q.task.kind === "choice" ? q.task.type : q.task.kind;
}

export type KindStat = { kind: KindKey; count: number; average: number };

/** 種類ごとの解答数と平均点（採点のない解答は数えない）。直近 limit 回まで。 */
export function statsByKind(
  questions: readonly Question[],
  attempts: readonly Attempt[],
  limit = 20,
): KindStat[] {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const buckets = new Map<KindKey, number[]>();
  const sorted = [...attempts].sort((a, b) => b.answeredAt.localeCompare(a.answeredAt));
  for (const a of sorted) {
    const q = byId.get(a.questionId);
    const s = attemptScore(a);
    if (!q || s === null) continue;
    const list = buckets.get(kindKey(q)) ?? [];
    if (list.length < limit) list.push(s);
    buckets.set(kindKey(q), list);
  }
  return [...buckets.entries()]
    .map(([kind, list]) => ({ kind, count: list.length, average: list.reduce((x, y) => x + y, 0) / list.length }))
    .sort((a, b) => a.average - b.average);
}

/** 聞くだけで（本文を見ずに）解いた割合。 */
export function listeningOnlyRate(attempts: readonly Attempt[]): number | null {
  if (attempts.length === 0) return null;
  return attempts.filter((a) => !a.transcriptShown).length / attempts.length;
}
