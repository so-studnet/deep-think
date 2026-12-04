import {
  CHOICE_TYPES,
  GENRES,
  LEVELS,
  type Line,
  type Pack,
  type Passage,
  type Question,
  type Task,
} from "./types";

// パック（JSON）の検証。壊れた問題は捨てて、残りを使う。

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isStrArr = (v: unknown, min: number): v is string[] =>
  Array.isArray(v) && v.length >= min && v.every(isStr);
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

function parseLine(v: unknown): Line | null {
  if (!isObj(v) || !isStr(v.text)) return null;
  if (v.speaker !== undefined && !isStr(v.speaker)) return null;
  return v.speaker === undefined ? { text: v.text } : { speaker: v.speaker, text: v.text };
}

function parsePassage(v: unknown): Passage | null {
  if (!isObj(v)) return null;
  const { level, genre, title, situation, lines, keyPoints } = v;
  if (!isOneOf(LEVELS, level) || !isOneOf(GENRES, genre)) return null;
  if (!isStr(title) || !isStr(situation) || !isStrArr(keyPoints, 1)) return null;
  if (!Array.isArray(lines) || lines.length === 0) return null;
  const parsed = lines.map(parseLine);
  if (parsed.some((l) => l === null)) return null;
  return { level, genre, title, situation, lines: parsed as Line[], keyPoints };
}

function parseTask(v: unknown, passage: Passage): Task | null {
  if (!isObj(v)) return null;
  switch (v.kind) {
    case "summary":
      return isStr(v.modelAnswer) ? { kind: "summary", modelAnswer: v.modelAnswer } : null;
    case "paraphrase": {
      if (!isStr(v.target) || !isStr(v.modelAnswer)) return null;
      const target = v.target;
      if (!passage.lines.some((l) => l.text.includes(target))) return null;
      return { kind: "paraphrase", target, modelAnswer: v.modelAnswer };
    }
    case "choice": {
      const { type, question, options, answerIndex, explanation } = v;
      if (!isOneOf(CHOICE_TYPES, type) || !isStr(question) || !isStr(explanation)) return null;
      if (!isStrArr(options, 2) || new Set(options).size !== options.length) return null;
      if (!Number.isInteger(answerIndex)) return null;
      const idx = answerIndex as number;
      if (idx < 0 || idx >= options.length) return null;
      return { kind: "choice", type, question, options, answerIndex: idx, explanation };
    }
    default:
      return null;
  }
}

export function parseQuestion(v: unknown): Question | null {
  if (!isObj(v) || !isStr(v.id)) return null;
  const passage = parsePassage(v.passage);
  if (!passage) return null;
  const task = parseTask(v.task, passage);
  if (!task) return null;
  return { id: v.id, passage, task };
}

export type ParseResult = { pack: Pack | null; skipped: number };

/** パックを検証する。id が重複した問題は先のものを残す。 */
export function parsePack(v: unknown): ParseResult {
  if (!isObj(v) || v.version !== 1 || !isStr(v.id) || !isStr(v.title)) {
    return { pack: null, skipped: 0 };
  }
  if (!Array.isArray(v.questions)) return { pack: null, skipped: 0 };
  const seen = new Set<string>();
  const questions: Question[] = [];
  for (const raw of v.questions) {
    const q = parseQuestion(raw);
    if (!q || seen.has(q.id)) continue;
    seen.add(q.id);
    questions.push(q);
  }
  return {
    pack: { version: 1, id: v.id, title: v.title, questions },
    skipped: v.questions.length - questions.length,
  };
}

/** 本文の全文（採点や表示に使う）。 */
export function transcriptText(p: Passage): string {
  return p.lines.map((l) => (l.speaker ? `${l.speaker}: ${l.text}` : l.text)).join("\n");
}
