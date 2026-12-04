import "server-only";

import { buildMessages, parseGrading, rubricPoints, type FollowUp, type Grading } from "@/lib/domain/grading";
import type { Question } from "@/lib/domain/types";

// Groq の OpenAI 互換 API で採点する。fetch を外から渡せるのでテストできる。

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const DEFAULT_MODEL = "llama-3.3-70b-versatile";

export type GradeError =
  | { kind: "rate_limited" }
  | { kind: "upstream"; status: number; detail: string }
  | { kind: "bad_output" };

export type GradeResult = { ok: true; grading: Grading } | { ok: false; error: GradeError };

export async function gradeWithGroq(
  q: Question,
  answer: string,
  followUp: FollowUp | undefined,
  opts: { apiKey: string; model?: string; fetch?: typeof fetch },
): Promise<GradeResult> {
  const doFetch = opts.fetch ?? fetch;
  const rubric = rubricPoints(q);
  const final = followUp !== undefined;
  const body = JSON.stringify({
    model: opts.model || DEFAULT_MODEL,
    messages: buildMessages(q, answer, followUp),
    temperature: 0.2,
    response_format: { type: "json_object" },
  });

  // 返答の形が崩れていたら 1 回だけやり直す
  for (let attempt = 0; attempt < 2; attempt++) {
    let res: Response;
    try {
      res = await doFetch(GROQ_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
        body,
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      return { ok: false, error: { kind: "upstream", status: 0, detail: String(e).slice(0, 300) } };
    }
    if (res.status === 429) return { ok: false, error: { kind: "rate_limited" } };
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      return { ok: false, error: { kind: "upstream", status: res.status, detail } };
    }
    const data = (await res.json().catch(() => null)) as
      | { choices?: { message?: { content?: string } }[] }
      | null;
    const content = data?.choices?.[0]?.message?.content;
    const grading = typeof content === "string" ? parseGrading(content, rubric, final) : null;
    if (grading) return { ok: true, grading };
  }
  return { ok: false, error: { kind: "bad_output" } };
}

/** 合言葉の比較（長さ以外の情報を時間で漏らさない）。 */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
