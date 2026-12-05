import "server-only";

import { MAX_ANSWER_LENGTH, type FollowUp, type Grading } from "@/lib/domain/grading";
import { parseQuestion, transcriptText } from "@/lib/domain/pack";
import { gradeWithGroq } from "./groq";

// /api/grade の中身。環境変数と fetch を外から渡してテストできる形にしている。

export type GradeEnv = { GROQ_API_KEY?: string; GROQ_MODEL?: string };

export type HandlerResult =
  | { status: 200; body: { grading: Grading } }
  | { status: 400 | 429 | 502 | 503; body: { error: string; detail?: string } };

const MAX_PASSAGE_LENGTH = 6000;

const isNonEmpty = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim() !== "" && v.length <= max;

export async function handleGrade(
  body: unknown,
  env: GradeEnv,
  doFetch?: typeof fetch,
): Promise<HandlerResult> {
  if (!env.GROQ_API_KEY) return { status: 503, body: { error: "not_configured" } };

  if (typeof body !== "object" || body === null) return { status: 400, body: { error: "bad_request" } };
  const { question, answer, followUp } = body as Record<string, unknown>;
  if (!isNonEmpty(answer, MAX_ANSWER_LENGTH)) {
    return { status: 400, body: { error: "bad_request" } };
  }
  let fu: FollowUp | undefined;
  if (followUp !== undefined) {
    const f = followUp as Record<string, unknown> | null;
    if (!f || !isNonEmpty(f.question, 500) || !isNonEmpty(f.reply, MAX_ANSWER_LENGTH)) {
      return { status: 400, body: { error: "bad_request" } };
    }
    fu = { question: f.question, reply: f.reply };
  }

  // 問題はブラウザから受け取る（読み込んだパックはサーバーにないため）。形を検証し、長すぎる本文は断る
  const q = parseQuestion(question);
  if (!q || q.task.kind === "choice") return { status: 400, body: { error: "bad_question" } };
  if (transcriptText(q.passage).length > MAX_PASSAGE_LENGTH) return { status: 400, body: { error: "passage_too_long" } };

  const r = await gradeWithGroq(q, answer.trim(), fu, {
    apiKey: env.GROQ_API_KEY,
    model: env.GROQ_MODEL,
    fetch: doFetch,
  });
  if (r.ok) return { status: 200, body: { grading: r.grading } };
  if (r.error.kind === "rate_limited") return { status: 429, body: { error: "rate_limited" } };
  if (r.error.kind === "upstream") {
    return { status: 502, body: { error: "upstream", detail: `${r.error.status} ${r.error.detail}` } };
  }
  return { status: 502, body: { error: "bad_output" } };
}
