import {
  CHOICE_TYPES,
  GENRES,
  LEVELS,
  type Line,
  type Pack,
  type Passage,
  type Question,
  type Source,
  type Task,
  type Work,
} from "./types";

// パック（JSON）の検証。壊れた問題は捨てて、残りを使う。

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === "string" && v.trim() !== "";
const isStrArr = (v: unknown, min: number): v is string[] =>
  Array.isArray(v) && v.length >= min && v.every(isStr);
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

function parseLine(v: unknown): Line | null {
  if (!isObj(v) || !isStr(v.text)) return null;
  if (v.speaker !== undefined && !isStr(v.speaker)) return null;
  if (v.t !== undefined && !isTime(v.t)) return null;
  const line: Line = { text: v.text };
  if (v.speaker !== undefined) line.speaker = v.speaker as string;
  if (v.t !== undefined) line.t = v.t as number;
  return line;
}

const MAX_CLIP_SECONDS = 600;

export function parseSource(v: unknown): Source | null {
  if (!isObj(v)) return null;
  if (v.kind === "text") return { kind: "text" };
  if (!isTime(v.start) || !isTime(v.end) || v.end <= v.start || v.end - v.start > MAX_CLIP_SECONDS) return null;
  const { start, end } = v;
  if (v.kind === "youtube") {
    if (typeof v.videoId !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(v.videoId)) return null;
    if (!isStr(v.channel) || !isStr(v.videoTitle)) return null;
    return { kind: "youtube", videoId: v.videoId, start, end, channel: v.channel, videoTitle: v.videoTitle };
  }
  if (v.kind === "audio") {
    if (!isStr(v.url) || !/^https:\/\//.test(v.url) || !isStr(v.credit)) return null;
    return { kind: "audio", url: v.url, start, end, credit: v.credit };
  }
  return null;
}

function parseWork(v: unknown): Work | null | undefined {
  if (v === undefined) return undefined;
  if (!isObj(v) || !isStr(v.title) || !isStr(v.author)) return null;
  const w: Work = { title: v.title, author: v.author };
  if (v.year !== undefined) {
    if (!Number.isInteger(v.year)) return null;
    w.year = v.year as number;
  }
  if (v.textUrl !== undefined) {
    if (!isStr(v.textUrl) || !/^https:\/\//.test(v.textUrl)) return null;
    w.textUrl = v.textUrl;
  }
  return w;
}

function parsePassage(v: unknown): Passage | null {
  if (!isObj(v)) return null;
  const { level, genre, title, situation, lines, keyPoints } = v;
  if (!isOneOf(LEVELS, level) || !isOneOf(GENRES, genre)) return null;
  if (!isStr(title) || !isStr(situation) || !isStrArr(keyPoints, 1)) return null;
  if (!Array.isArray(lines) || lines.length === 0) return null;
  const source = parseSource(v.source);
  if (!source) return null;
  const work = parseWork(v.work);
  if (work === null) return null;
  const parsed = lines.map(parseLine);
  if (parsed.some((l) => l === null)) return null;
  const p: Passage = { level, genre, title, situation, source, lines: parsed as Line[], keyPoints };
  if (work) p.work = work;
  return p;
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

export type ParseResult = { pack: Pack | null; skipped: number; skippedIds: string[] };

/** パックを検証する。id が重複した問題は先のものを残す。 */
export function parsePack(v: unknown): ParseResult {
  const none: ParseResult = { pack: null, skipped: 0, skippedIds: [] };
  if (!isObj(v) || v.version !== 1 || !isStr(v.id) || !isStr(v.title)) return none;
  if (!Array.isArray(v.questions)) return none;
  const seen = new Set<string>();
  const questions: Question[] = [];
  const skippedIds: string[] = [];
  v.questions.forEach((raw: unknown, i: number) => {
    const q = parseQuestion(raw);
    if (!q || seen.has(q.id)) {
      skippedIds.push(isObj(raw) && isStr(raw.id) ? raw.id : `#${i + 1}`);
      return;
    }
    seen.add(q.id);
    questions.push(q);
  });
  return {
    pack: { version: 1, id: v.id, title: v.title, questions },
    skipped: skippedIds.length,
    skippedIds,
  };
}

/** 本文の全文（採点や表示に使う）。 */
export function transcriptText(p: Passage): string {
  return p.lines.map((l) => (l.speaker ? `${l.speaker}: ${l.text}` : l.text)).join("\n");
}
