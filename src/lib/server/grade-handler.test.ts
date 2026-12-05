import { describe, expect, it, vi } from "vitest";
import type { Question } from "@/lib/domain/types";
import { handleGrade } from "./grade-handler";

const summary: Question = {
  id: "s1",
  passage: {
    level: "B2", genre: "dialogue", title: "t", situation: "-",
    source: { kind: "youtube", videoId: "dQw4w9WgXcQ", start: 1, end: 40, channel: "c", videoTitle: "v" },
    lines: [{ speaker: "A", text: "I'm running late." }],
    keyPoints: ["A is late", "A will arrive soon"],
  },
  task: { kind: "summary", modelAnswer: "A is late." },
};
const choice: Question = {
  ...summary,
  id: "c1",
  task: { kind: "choice", type: "gist", question: "?", options: ["a", "b"], answerIndex: 0, explanation: "-" },
};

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
const req = (answer: string, question: unknown = summary) => ({ question, answer });

describe("handleGrade", () => {
  it("キーがなければ 503", async () => {
    expect((await handleGrade({}, {})).status).toBe(503);
  });
  it("入力が壊れていれば 400。選択問題・形の崩れた問題・長すぎる本文も 400", async () => {
    expect((await handleGrade(req(""), env)).status).toBe(400);
    expect((await handleGrade(req("x".repeat(1001)), env)).status).toBe(400);
    expect((await handleGrade(req("x", choice), env)).status).toBe(400);
    expect((await handleGrade(req("x", { id: "nope" }), env)).status).toBe(400);
    const long = { ...summary, passage: { ...summary.passage, lines: [{ text: "x".repeat(7000) }] } };
    expect((await handleGrade(req("x", long), env)).status).toBe(400);
  });
  it("Groq の結果を検証して返す。キーとモデルを渡し、本文を含める", async () => {
    const f = vi.fn(async () => groqResponse(okJson(summary.passage.keyPoints)));
    const r = await handleGrade(req("My summary"), { ...env, GROQ_MODEL: "m" }, f);
    expect(r.status).toBe(200);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k");
    const sent = JSON.parse(init.body as string);
    expect(sent.model).toBe("m");
    expect(sent.messages[1].content).toContain("I'm running late.");
    expect(sent.messages[1].content).toContain("YouTube");
    if (r.status === 200) expect(r.body.grading.points.every((p) => p.status === "covered")).toBe(true);
  });
  it("壊れた返答は 1 回だけやり直す", async () => {
    const f = vi
      .fn()
      .mockResolvedValueOnce(groqResponse("oops"))
      .mockResolvedValueOnce(groqResponse(okJson(summary.passage.keyPoints)));
    expect((await handleGrade(req("x"), env, f)).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
    const g = vi.fn(async () => groqResponse("oops"));
    expect((await handleGrade(req("x"), env, g)).status).toBe(502);
    expect(g).toHaveBeenCalledTimes(2);
  });
  it("通信エラーは 502", async () => {
    const f = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect((await handleGrade(req("x"), env, f)).status).toBe(502);
  });
  it("回数制限は 429", async () => {
    const f = vi.fn(async () => new Response("", { status: 429 }));
    expect((await handleGrade(req("x"), env, f)).status).toBe(429);
  });
});
