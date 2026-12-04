import { parseGrading, type FollowUp, type Grading } from "./grading";
import type { Attempt, SelfCheck } from "./types";

// localStorage に保存するデータの形と読み込み。壊れた要素は捨てる。

export const STORAGE_KEY = "deep-think:v1";

export type SavedData = { attempts: Attempt[] };

export const EMPTY: SavedData = { attempts: [] };

const SELF_CHECKS: readonly SelfCheck[] = ["good", "partial", "missed"];

function parseAttempt(v: unknown): Attempt | null {
  if (typeof v !== "object" || v === null) return null;
  const a = v as Record<string, unknown>;
  if (typeof a.id !== "string" || typeof a.questionId !== "string") return null;
  if (typeof a.answeredAt !== "string" || Number.isNaN(Date.parse(a.answeredAt))) return null;
  const base = {
    id: a.id,
    questionId: a.questionId,
    answeredAt: a.answeredAt,
    transcriptShown: a.transcriptShown === true,
  };
  if (a.kind === "choice") {
    if (!Number.isInteger(a.selected) || typeof a.correct !== "boolean") return null;
    return { ...base, kind: "choice", selected: a.selected as number, correct: a.correct };
  }
  if (a.kind === "summary" || a.kind === "paraphrase") {
    if (typeof a.answer !== "string") return null;
    const out: Attempt = { ...base, kind: a.kind, answer: a.answer };
    const selfCheck = SELF_CHECKS.find((s) => s === a.selfCheck);
    if (selfCheck) out.selfCheck = selfCheck;
    const grading = reviveGrading(a.grading);
    if (grading) out.grading = grading;
    const followUp = reviveFollowUp(a.followUp);
    if (followUp) out.followUp = followUp;
    return out;
  }
  return null;
}

function reviveGrading(v: unknown): Grading | null {
  if (typeof v !== "object" || v === null) return null;
  const points = (v as { points?: unknown }).points;
  if (!Array.isArray(points)) return null;
  const rubric = points.map((p) => (typeof p?.point === "string" ? p.point : "")).filter(Boolean);
  if (rubric.length !== points.length) return null;
  return parseGrading(JSON.stringify(v), rubric, false);
}

function reviveFollowUp(v: unknown): FollowUp | null {
  if (typeof v !== "object" || v === null) return null;
  const { question, reply } = v as Record<string, unknown>;
  return typeof question === "string" && typeof reply === "string" ? { question, reply } : null;
}

export function parseSaved(raw: string | null): SavedData {
  if (!raw) return EMPTY;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return EMPTY;
  }
  if (typeof v !== "object" || v === null) return EMPTY;
  const list = (v as { attempts?: unknown }).attempts;
  if (!Array.isArray(list)) return EMPTY;
  return { attempts: list.map(parseAttempt).filter((a): a is Attempt => a !== null) };
}
