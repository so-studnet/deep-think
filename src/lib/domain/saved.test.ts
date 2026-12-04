import { describe, expect, it } from "vitest";
import { EMPTY, parseSaved } from "./saved";

describe("parseSaved", () => {
  it("空・壊れた JSON は空データ", () => {
    expect(parseSaved(null)).toEqual(EMPTY);
    expect(parseSaved("{")).toEqual(EMPTY);
    expect(parseSaved("[]")).toEqual(EMPTY);
  });
  it("壊れた要素だけ捨てる", () => {
    const raw = JSON.stringify({
      attempts: [
        { id: "1", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", kind: "choice", selected: 1, correct: true },
        { id: "2", questionId: "q", answeredAt: "not a date", kind: "choice", selected: 1, correct: true },
        { id: "3", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", kind: "summary", answer: "a", selfCheck: "wat" },
        { id: "4", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", kind: "unknown" },
      ],
    });
    const { attempts } = parseSaved(raw);
    expect(attempts.map((a) => a.id)).toEqual(["1", "3"]);
    expect(attempts[0].transcriptShown).toBe(false);
    expect("selfCheck" in attempts[1]).toBe(false);
  });
});

describe("parseSaved（AI 採点）", () => {
  it("採点結果と問い直しを読み戻す。壊れた採点だけ捨てる", () => {
    const grading = {
      points: [{ point: "p", status: "covered", comment: "c" }],
      language: { corrected: "x", issues: [], natural: "y" },
      followUp: null,
      overall: "o",
    };
    const raw = JSON.stringify({
      attempts: [
        { id: "1", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", kind: "summary", answer: "a", grading, followUp: { question: "?", reply: "r" } },
        { id: "2", questionId: "q", answeredAt: "2026-01-01T00:00:00Z", kind: "summary", answer: "a", grading: { points: "bad" } },
      ],
    });
    const [a, b] = parseSaved(raw).attempts;
    expect(a.kind === "summary" && a.grading?.points[0].status).toBe("covered");
    expect(a.kind === "summary" && a.followUp?.reply).toBe("r");
    expect(b.kind === "summary" && b.grading).toBeUndefined();
  });
});
