import { describe, expect, it, vi } from "vitest";
import { QUESTIONS } from "@/content";
import { handleGrade } from "./grade-handler";

const summary = QUESTIONS.find((q) => q.task.kind === "summary")!;
const choice = QUESTIONS.find((q) => q.task.kind === "choice")!;

const okJson = (points: string[]) =>
  JSON.stringify({
    points: points.map((p) => ({ point: p, status: "covered", comment: "ok" })),
    language: { corrected: "c", issues: [], natural: "n" },
    followUp: null,
    overall: "good",
  });
const groqResponse = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });

const env = { GROQ_API_KEY: "k" };

describe("handleGrade", () => {
  it("キーがなければ 503", async () => {
    expect((await handleGrade({}, {})).status).toBe(503);
  });
  it("入力が壊れていれば 400、選択問題や未知の問題は 404", async () => {
    expect((await handleGrade({ questionId: summary.id, answer: "" }, env)).status).toBe(400);
    expect((await handleGrade({ questionId: summary.id, answer: "x".repeat(1001) }, env)).status).toBe(400);
    expect((await handleGrade({ questionId: choice.id, answer: "x" }, env)).status).toBe(404);
    expect((await handleGrade({ questionId: "nope", answer: "x" }, env)).status).toBe(404);
  });
  it("Groq の結果を検証して返す。キーとモデルを渡す", async () => {
    const f = vi.fn(async () => groqResponse(okJson(summary.passage.keyPoints)));
    const r = await handleGrade({ questionId: summary.id, answer: "My summary" }, { ...env, GROQ_MODEL: "m" }, f);
    expect(r.status).toBe(200);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k");
    expect(JSON.parse(init.body as string).model).toBe("m");
    if (r.status === 200) expect(r.body.grading.points.every((p) => p.status === "covered")).toBe(true);
  });
  it("壊れた返答は 1 回だけやり直す", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(groqResponse("oops"))
      .mockResolvedValueOnce(groqResponse(okJson(summary.passage.keyPoints)));
    expect((await handleGrade({ questionId: summary.id, answer: "x" }, env, f)).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
    const g = vi.fn(async () => groqResponse("oops"));
    expect((await handleGrade({ questionId: summary.id, answer: "x" }, env, g)).status).toBe(502);
    expect(g).toHaveBeenCalledTimes(2);
  });
  it("通信エラーは 502", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const r = await handleGrade({ questionId: summary.id, answer: "x" }, env, f);
    expect(r.status).toBe(502);
  });
  it("回数制限は 429", async () => {
    const f = vi.fn(async () => new Response("", { status: 429 }));
    expect((await handleGrade({ questionId: summary.id, answer: "x" }, env, f)).status).toBe(429);
  });
});
