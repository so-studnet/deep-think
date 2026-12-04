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
