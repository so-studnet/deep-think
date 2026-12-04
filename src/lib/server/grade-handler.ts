import "server-only";

import { QUESTIONS } from "@/content";
import { MAX_ANSWER_LENGTH, type FollowUp, type Grading } from "@/lib/domain/grading";
import { gradeWithGroq, safeEqual } from "./groq";

// /api/grade の中身。環境変数と fetch を外から渡してテストできる形にしている。

export type GradeEnv = { GROQ_API_KEY?: string; GROQ_MODEL?: string; APP_PASSCODE?: string };

export type HandlerResult =
  | { status: 200; body: { grading: Grading } }
  | { status: 400 | 401 | 404 | 429 | 502 | 503; body: { error: string; detail?: string } };

const isNonEmpty = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim() !== "" && v.length <= max;

export async function handleGrade(
  body: unknown,
  passcode: string | null,
  env: GradeEnv,
  doFetch?: typeof fetch,
): Promise<HandlerResult> {
  if (!env.GROQ_API_KEY) return { status: 503, body: { error: "not_configured" } };
  if (env.APP_PASSCODE && !safeEqual(passcode ?? "", env.APP_PASSCODE)) {
    return { status: 401, body: { error: "bad_passcode" } };
  }

  if (typeof body !== "object" || body === null) return { status: 400, body: { error: "bad_request" } };
  const { questionId, answer, followUp } = body as Record<string, unknown>;
  if (typeof questionId !== "string" || !isNonEmpty(answer, MAX_ANSWER_LENGTH)) {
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

  // 問題文はクライアントから受け取らず、サーバーにある問題を使う
  const q = QUESTIONS.find((x) => x.id === questionId);
  if (!q || q.task.kind === "choice") return { status: 404, body: { error: "unknown_question" } };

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
