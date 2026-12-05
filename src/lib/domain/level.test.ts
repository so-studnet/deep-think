import { describe, expect, it } from "vitest";
import { autoLevel, poolFor, resolveLevel } from "./level";
import type { Attempt, Level, Question } from "./types";

const q = (id: string, level: Level): Question => ({
  id,
  passage: { level, genre: "monologue", title: id, situation: "-", source: { kind: "text" }, lines: [{ text: "x" }], keyPoints: ["x"] },
  task: { kind: "choice", type: "gist", question: "?", options: ["a", "b"], answerIndex: 0, explanation: "-" },
});
const at = (questionId: string, i: number, correct: boolean): Attempt => ({
  id: `${questionId}-${i}`, questionId, answeredAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  transcriptShown: false, kind: "choice", selected: 0, correct,
});

const qs = [q("b1a", "B1"), q("b1b", "B1"), q("b2a", "B2"), q("c1a", "C1")];

describe("autoLevel", () => {
  it("最初は一番下のレベル", () => {
    expect(autoLevel(qs, [])).toBe("B1");
  });
  it("直近 8 回以上で 80% 以上なら次へ", () => {
    const good = Array.from({ length: 8 }, (_, i) => at(i % 2 ? "b1a" : "b1b", i, true));
    expect(autoLevel(qs, good)).toBe("B2");
  });
  it("回数が足りない・正答率が低いと上がらない", () => {
    expect(autoLevel(qs, Array.from({ length: 7 }, (_, i) => at("b1a", i, true)))).toBe("B1");
    const mixed = Array.from({ length: 10 }, (_, i) => at("b1a", i, i % 3 !== 0));
    expect(autoLevel(qs, mixed)).toBe("B1");
  });
  it("昔の失敗は直近 10 回から外れる", () => {
    const old = Array.from({ length: 5 }, (_, i) => at("b1a", i, false));
    const recent = Array.from({ length: 10 }, (_, i) => at("b1b", 10 + i, true));
    expect(autoLevel(qs, [...old, ...recent])).toBe("B2");
  });
  it("問題がなければ null", () => {
    expect(autoLevel([], [])).toBeNull();
  });
});

describe("resolveLevel", () => {
  it("手動指定が問題にあるレベルならそれ、なければ自動", () => {
    expect(resolveLevel("C1", qs, [])).toBe("C1");
    expect(resolveLevel("C2", qs, [])).toBe("B1");
  });
});

describe("poolFor", () => {
  it("そのレベル + 下のレベルの要復習", () => {
    const pool = poolFor(qs, [at("b1a", 0, false), at("b1b", 1, true)], "B2");
    expect(pool.map((x) => x.id)).toEqual(["b1a", "b2a"]);
  });
});
