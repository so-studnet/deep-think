import { describe, expect, it } from "vitest";
import { listeningOnlyRate, statsByKind } from "./history";
import type { Attempt, Question } from "./types";

const choice = (id: string, type: "gist" | "next"): Question => ({
  id,
  passage: { level: "B1", genre: "monologue", title: id, situation: "-", source: { kind: "text" }, lines: [{ text: "x" }], keyPoints: ["x"] },
  task: { kind: "choice", type, question: "?", options: ["a", "b"], answerIndex: 0, explanation: "-" },
});
const at = (questionId: string, i: number, correct: boolean, shown = false): Attempt => ({
  id: `${questionId}${i}`, questionId, answeredAt: `2026-01-01T00:0${i}:00Z`, transcriptShown: shown,
  kind: "choice", selected: 0, correct,
});

describe("statsByKind", () => {
  it("種類ごとの平均を低い順に", () => {
    const qs = [choice("a", "gist"), choice("b", "next")];
    const s = statsByKind(qs, [at("a", 1, true), at("b", 2, false), at("b", 3, true), at("x", 4, true)]);
    expect(s).toEqual([
      { kind: "next", count: 2, average: 0.5 },
      { kind: "gist", count: 1, average: 1 },
    ]);
  });
  it("直近 limit 回まで", () => {
    const qs = [choice("a", "gist")];
    const s = statsByKind(qs, [at("a", 1, false), at("a", 2, true)], 1);
    expect(s[0]).toEqual({ kind: "gist", count: 1, average: 1 });
  });
});

describe("listeningOnlyRate", () => {
  it("本文を見なかった割合", () => {
    expect(listeningOnlyRate([])).toBeNull();
    expect(listeningOnlyRate([at("a", 1, true, true), at("a", 2, true)])).toBe(0.5);
  });
});
