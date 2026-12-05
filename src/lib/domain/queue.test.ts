import { describe, expect, it } from "vitest";
import { pickNext } from "./queue";
import type { Attempt, Question } from "./types";

const q = (id: string): Question => ({
  id,
  passage: { level: "B1", genre: "monologue", title: id, situation: "-", source: { kind: "text" }, lines: [{ text: "x" }], keyPoints: ["x"] },
  task: { kind: "summary", modelAnswer: "x" },
});
const choiceAt = (questionId: string, at: string, correct: boolean): Attempt => ({
  id: `${questionId}-${at}`,
  questionId,
  answeredAt: at,
  transcriptShown: false,
  kind: "choice",
  selected: 0,
  correct,
});

describe("pickNext", () => {
  const qs = [q("a"), q("b"), q("c")];
  it("未回答を先に出す", () => {
    expect(pickNext(qs, [choiceAt("a", "2026-01-01T00:00:00Z", true)])?.id).toBe("b");
  });
  it("全部解いたら、要復習のうち古いものを出す", () => {
    const at = [
      choiceAt("a", "2026-01-01T00:00:00Z", true),
      choiceAt("b", "2026-01-02T00:00:00Z", false),
      choiceAt("c", "2026-01-03T00:00:00Z", false),
    ];
    expect(pickNext(qs, at)?.id).toBe("b");
  });
  it("直近の解答で判断する（後で正解したら復習扱いしない）", () => {
    const at = [
      choiceAt("a", "2026-01-01T00:00:00Z", false),
      choiceAt("a", "2026-01-05T00:00:00Z", true),
      choiceAt("b", "2026-01-02T00:00:00Z", true),
      choiceAt("c", "2026-01-03T00:00:00Z", true),
    ];
    expect(pickNext(qs, at)?.id).toBe("b");
  });
  it("直前の問題は避ける", () => {
    expect(pickNext(qs, [], "a")?.id).toBe("b");
  });
  it("1 問しかなければそれを出す。0 問なら null", () => {
    expect(pickNext([q("a")], [], "a")?.id).toBe("a");
    expect(pickNext([], [])).toBeNull();
  });
  it("自己評価 partial は要復習", () => {
    const at: Attempt[] = [
      choiceAt("a", "2026-01-01T00:00:00Z", true),
      { id: "x", questionId: "b", answeredAt: "2026-01-02T00:00:00Z", transcriptShown: true, kind: "summary", answer: "s", selfCheck: "good" },
      { id: "y", questionId: "c", answeredAt: "2026-01-03T00:00:00Z", transcriptShown: true, kind: "summary", answer: "s", selfCheck: "partial" },
    ];
    expect(pickNext(qs, at)?.id).toBe("c");
  });
});

describe("attemptScore", () => {
  it("AI 採点があれば理解の点数を使う", async () => {
    const { attemptScore } = await import("./queue");
    const a: Attempt = {
      id: "1", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", transcriptShown: false, kind: "summary", answer: "x",
      grading: {
        points: [{ point: "a", status: "covered", comment: "" }, { point: "b", status: "missing", comment: "" }],
        language: { corrected: "", issues: [], natural: "" }, followUp: null, overall: "",
      },
      selfCheck: "good",
    };
    expect(attemptScore(a)).toBe(0.5);
    expect(attemptScore({ ...a, grading: undefined })).toBe(1);
    expect(attemptScore({ ...a, grading: undefined, selfCheck: undefined })).toBeNull();
  });
});
