import { transcriptText } from "./pack";
import type { Question } from "./types";

// AI 採点の入出力。AI には「要点ごとの判定」と「英語の添削」だけを返させ、点数はアプリ側で計算する（AI の点数はぶれるため）。

export const POINT_STATUSES = ["covered", "missing", "wrong", "ambiguous"] as const;
export type PointStatus = (typeof POINT_STATUSES)[number];

export type PointResult = { point: string; status: PointStatus; comment: string };
export type LanguageIssue = { original: string; fix: string; explanation: string };

export type Grading = {
  points: PointResult[];
  language: {
    /** 文法・語法だけ直した版 */
    corrected: string;
    issues: LanguageIssue[];
    /** ネイティブならこう言う、という自然な版 */
    natural: string;
  };
  /** あいまいな点を確かめる質問（英語）。問い直し後は null。 */
  followUp: string | null;
  /** 全体のひと言（日本語） */
  overall: string;
};

export type FollowUp = { question: string; reply: string };

/** 採点の依頼。読み込んだパックの問題はサーバーにないので、問題そのものを送る。 */
export type GradeRequest = { question: Question; answer: string; followUp?: FollowUp };

export const MAX_ANSWER_LENGTH = 1000;

/** 採点の観点。要約は要点リスト、言い換えは「その表現のこの場面での意味が伝わるか」。 */
export function rubricPoints(q: Question): string[] {
  if (q.task.kind === "summary") return q.passage.keyPoints;
  if (q.task.kind === "paraphrase") {
    return [
      `Conveys what "${q.task.target}" means in this context (not a word-for-word reading)`,
      "Uses different wording, not a copy of the expression",
    ];
  }
  return [];
}

/** 言い換える表現を含む本文の文（AI に文脈として渡す）。 */
export function targetSentence(q: Question): string | null {
  if (q.task.kind !== "paraphrase") return null;
  const target = q.task.target;
  return q.passage.lines.find((l) => l.text.includes(target))?.text ?? null;
}

export type ChatMessage = { role: "system" | "user"; content: string };

const SYSTEM = `You are a friendly but precise English teacher grading a Japanese learner (around TOEIC 600, aiming for natural conversational English).
Grade TWO things separately:
1. Comprehension: for each rubric point, decide if the learner's answer shows it.
   - "covered": clearly expressed (different wording is fine; small grammar mistakes do not matter here)
   - "missing": not mentioned
   - "wrong": contradicts the passage
   - "ambiguous": you cannot tell what the learner means (e.g. unclear pronoun, vague word, sentence that can be read two ways)
2. Language: grammar, word choice and naturalness. Do not judge comprehension here.

Reply with ONLY a JSON object of this shape:
{
  "points": [{ "point": "<rubric point, copied>", "status": "covered|missing|wrong|ambiguous", "comment": "<short reason in Japanese>" }],
  "language": {
    "corrected": "<the learner's answer with only grammar/usage errors fixed; same as the answer if there are none>",
    "issues": [{ "original": "<learner's words>", "fix": "<fixed words>", "explanation": "<short explanation in Japanese>" }],
    "natural": "<how a native speaker would naturally say the same content, in casual spoken English>"
  },
  "followUp": "<one short question in simple English that asks the learner to clarify the ambiguous part, or null>",
  "overall": "<one or two encouraging sentences in Japanese>"
}
Rules:
- Return the rubric points in the same order, one entry each.
- Set "followUp" only when at least one point is "ambiguous"; otherwise null.
- Keep "issues" to the 3 most important ones. Do not invent errors.`;

export function buildMessages(q: Question, answer: string, followUp?: FollowUp): ChatMessage[] {
  const task =
    q.task.kind === "summary"
      ? "Summarize the passage in 1-2 sentences."
      : q.task.kind === "paraphrase"
        ? `Rewrite the expression "${q.task.target}" in plain English so that its meaning in this context is clear. It is an idiom or figurative expression that cannot be understood word for word. It appears in: "${targetSentence(q)}"`
        : "";
  const src = q.passage.work
    ? `from the book "${q.passage.work.title}" by ${q.passage.work.author}${q.passage.work.year ? ` (${q.passage.work.year})` : ""}`
    : q.passage.source.kind === "youtube"
      ? `from a YouTube video (transcript; spoken English)`
      : "";
  const lines = [
    `Passage (${q.passage.genre}${src ? `, ${src}` : ""}):`,
    transcriptText(q.passage),
    "",
    `Task: ${task}`,
    "Rubric points:",
    ...rubricPoints(q).map((p, i) => `${i + 1}. ${p}`),
    "",
    `Learner's answer: ${answer}`,
  ];
  if (followUp) {
    lines.push(
      "",
      `You asked the learner: ${followUp.question}`,
      `Learner's clarification: ${followUp.reply}`,
      "",
      'Use the clarification to resolve ambiguous points. This is the final grading: do not use "ambiguous" (choose the closest other status) and set "followUp" to null. Grade "language" on the original answer.',
    );
  }
  return [
    { role: "system", content: SYSTEM },
    { role: "user", content: lines.join("\n") },
  ];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/**
 * AI の返答を検証する。要点は rubric の順に並べ直し、欠けた要点は "missing" にする。
 * final（問い直し後）なら ambiguous を missing に、followUp を null にする。
 * 形が大きく崩れていたら null（呼び出し側で再試行する）。
 */
export function parseGrading(raw: string, rubric: readonly string[], final: boolean): Grading | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObj(v) || !Array.isArray(v.points) || !isObj(v.language)) return null;

  const given = v.points.filter(isObj);
  const points: PointResult[] = rubric.map((point, i) => {
    const match = given.find((p) => str(p.point) === point) ?? given[i];
    const status = POINT_STATUSES.find((s) => s === match?.status) ?? "missing";
    return {
      point,
      status: final && status === "ambiguous" ? "missing" : status,
      comment: str(match?.comment),
    };
  });

  const lang = v.language;
  const issues = Array.isArray(lang.issues)
    ? lang.issues
        .filter(isObj)
        .map((x) => ({ original: str(x.original), fix: str(x.fix), explanation: str(x.explanation) }))
        .filter((x) => x.original && x.fix && x.original !== x.fix)
        .slice(0, 3)
    : [];
  const corrected = str(lang.corrected);
  const natural = str(lang.natural);
  if (!corrected && !natural) return null;

  const hasAmbiguous = points.some((p) => p.status === "ambiguous");
  const followUp = !final && hasAmbiguous ? str(v.followUp) || null : null;
  // 質問が返ってこなかったら、問い直しはせず ambiguous を missing 扱いにする
  const settled = hasAmbiguous && !followUp
    ? points.map((p) => (p.status === "ambiguous" ? { ...p, status: "missing" as const } : p))
    : points;

  return {
    points: settled,
    language: { corrected: corrected || natural, issues, natural: natural || corrected },
    followUp,
    overall: str(v.overall),
  };
}

/** 内容の理解の点数（0〜1）。covered=1、ambiguous=0.5、それ以外=0。 */
export function comprehensionScore(g: Grading): number {
  if (g.points.length === 0) return 0;
  const sum = g.points.reduce((s, p) => s + (p.status === "covered" ? 1 : p.status === "ambiguous" ? 0.5 : 0), 0);
  return sum / g.points.length;
}
