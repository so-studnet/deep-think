import { attemptScore, lastAttempts, needsReview } from "./queue";
import { LEVELS, type Attempt, type Level, type Question } from "./types";

// 出題レベルの自動調整。
// 低いレベルから順に、そのレベルの直近 WINDOW 回の平均が UP_AT 以上（かつ MIN_ATTEMPTS 回以上）なら次のレベルへ進む。

export const WINDOW = 10;
export const MIN_ATTEMPTS = 8;
export const UP_AT = 0.8;

export type LevelSetting = "auto" | Level;

export function levelsIn(questions: readonly Question[]): Level[] {
  return LEVELS.filter((l) => questions.some((q) => q.passage.level === l));
}

export function autoLevel(questions: readonly Question[], attempts: readonly Attempt[]): Level | null {
  const levels = levelsIn(questions);
  if (levels.length === 0) return null;
  const levelOf = new Map(questions.map((q) => [q.id, q.passage.level]));
  const sorted = [...attempts].sort((a, b) => a.answeredAt.localeCompare(b.answeredAt));
  for (let i = 0; i < levels.length - 1; i++) {
    const scores = sorted
      .filter((a) => levelOf.get(a.questionId) === levels[i])
      .map(attemptScore)
      .filter((s): s is number => s !== null)
      .slice(-WINDOW);
    const avg = scores.reduce((x, y) => x + y, 0) / (scores.length || 1);
    if (scores.length < MIN_ATTEMPTS || avg < UP_AT) return levels[i];
  }
  return levels[levels.length - 1];
}

export function resolveLevel(
  setting: LevelSetting,
  questions: readonly Question[],
  attempts: readonly Attempt[],
): Level | null {
  if (setting !== "auto" && levelsIn(questions).includes(setting)) return setting;
  return autoLevel(questions, attempts);
}

/** 出題の候補：そのレベルの問題 + それより下のレベルで要復習の問題。 */
export function poolFor(questions: readonly Question[], attempts: readonly Attempt[], level: Level): Question[] {
  const rank = (l: Level) => LEVELS.indexOf(l);
  const last = lastAttempts(attempts);
  return questions.filter((q) => {
    if (q.passage.level === level) return true;
    if (rank(q.passage.level) > rank(level)) return false;
    const a = last.get(q.id);
    return a !== undefined && needsReview(a);
  });
}
