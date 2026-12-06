import { describe, expect, it } from "vitest";
import { buildMessages, comprehensionScore, parseGrading, rubricPoints, targetSentence } from "./grading";
import type { Question } from "./types";

const summaryQ: Question = {
  id: "s",
  passage: {
    level: "B1", genre: "dialogue", title: "t", situation: "-", source: { kind: "text" },
    lines: [{ speaker: "A", text: "I'm late." }],
    keyPoints: ["A is late", "A apologizes"],
  },
  task: { kind: "summary", modelAnswer: "A is late and says sorry." },
};
const rubric = rubricPoints(summaryQ);
const lang = { corrected: "A is late.", issues: [], natural: "A's running late." };

describe("rubricPoints", () => {
  it("要約は要点、言い換えは意味と言い換えの 2 観点", () => {
    expect(rubric).toEqual(["A is late", "A apologizes"]);
    const p: Question = { ...summaryQ, task: { kind: "paraphrase", target: "late", modelAnswer: "x" } };
    expect(rubricPoints(p)).toHaveLength(2);
    expect(rubricPoints(p)[0]).toContain('"late"');
  });
  it("言い換えは表現と、それを含む文を AI に渡す", () => {
    const p: Question = { ...summaryQ, task: { kind: "paraphrase", target: "late", modelAnswer: "x" } };
    expect(targetSentence(p)).toBe("I'm late.");
    expect(buildMessages(p, "x")[1].content).toContain('expression "late"');
    expect(buildMessages(p, "x")[1].content).toContain('It appears in: "I\'m late."');
    expect(targetSentence(summaryQ)).toBeNull();
  });
});

describe("buildMessages", () => {
  it("本文・要点・解答を入れ、問い直し後は最終採点の指示を足す", () => {
    const m = buildMessages(summaryQ, "He is late", { question: "Who is he?", reply: "A" });
    expect(m[1].content).toContain("A: I'm late.");
    expect(m[1].content).toContain("2. A apologizes");
    expect(m[1].content).toContain("Learner's clarification: A");
    expect(m[1].content).toContain("final grading");
    expect(buildMessages(summaryQ, "x")[1].content).not.toContain("final grading");
  });
});

describe("parseGrading", () => {
  it("JSON でなければ null", () => {
    expect(parseGrading("not json", rubric, false)).toBeNull();
    expect(parseGrading("{}", rubric, false)).toBeNull();
  });
  it("要点を rubric の順に並べ、欠けた要点は missing、未知の状態も missing", () => {
    const g = parseGrading(JSON.stringify({
      points: [{ point: "A apologizes", status: "weird", comment: "x" }],
      language: lang,
    }), rubric, false)!;
    expect(g.points.map((p) => [p.point, p.status])).toEqual([
      ["A is late", "missing"],
      ["A apologizes", "missing"],
    ]);
  });
  it("ambiguous があり質問もあれば問い直す", () => {
    const g = parseGrading(JSON.stringify({
      points: [{ point: "A is late", status: "ambiguous" }, { point: "A apologizes", status: "covered" }],
      language: lang, followUp: "Who is 'he'?", overall: "ok",
    }), rubric, false)!;
    expect(g.followUp).toBe("Who is 'he'?");
    expect(g.points[0].status).toBe("ambiguous");
  });
  it("ambiguous なのに質問がなければ missing 扱い", () => {
    const g = parseGrading(JSON.stringify({
      points: [{ point: "A is late", status: "ambiguous" }, { point: "A apologizes", status: "covered" }],
      language: lang, followUp: null,
    }), rubric, false)!;
    expect(g.followUp).toBeNull();
    expect(g.points[0].status).toBe("missing");
  });
  it("最終採点では問い直さない", () => {
    const g = parseGrading(JSON.stringify({
      points: [{ point: "A is late", status: "ambiguous" }, { point: "A apologizes", status: "covered" }],
      language: lang, followUp: "again?",
    }), rubric, true)!;
    expect(g.followUp).toBeNull();
    expect(g.points[0].status).toBe("missing");
  });
  it("添削は同じ文・空のものを捨て、3 件まで", () => {
    const issues = [
      { original: "a", fix: "a", explanation: "" },
      { original: "b", fix: "c", explanation: "1" },
      { original: "", fix: "c", explanation: "" },
      { original: "d", fix: "e", explanation: "2" },
      { original: "f", fix: "g", explanation: "3" },
      { original: "h", fix: "i", explanation: "4" },
    ];
    const g = parseGrading(JSON.stringify({ points: [], language: { ...lang, issues } }), rubric, false)!;
    expect(g.language.issues.map((i) => i.original)).toEqual(["b", "d", "f"]);
  });
});

describe("comprehensionScore", () => {
  it("covered=1, ambiguous=0.5", () => {
    const g = parseGrading(JSON.stringify({
      points: [{ point: "A is late", status: "covered" }, { point: "A apologizes", status: "wrong" }],
      language: lang,
    }), rubric, false)!;
    expect(comprehensionScore(g)).toBe(0.5);
  });
});
