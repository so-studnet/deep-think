import { describe, expect, it } from "vitest";
import { localDay, todayStats } from "./stats";
import type { Attempt } from "./types";

const JST = -540;

describe("localDay", () => {
  it("日本時間で日付を決める", () => {
    expect(localDay("2026-01-01T14:59:00Z", JST)).toBe("2026-01-01");
    expect(localDay("2026-01-01T15:00:00Z", JST)).toBe("2026-01-02");
  });
});

describe("todayStats", () => {
  it("今日の解答だけ数える", () => {
    const mk = (at: string, correct: boolean): Attempt => ({
      id: at, questionId: "q", answeredAt: at, transcriptShown: false, kind: "choice", selected: 0, correct,
    });
    const s = todayStats(
      [
        mk("2026-01-01T14:00:00Z", true), // 1/1 23:00 JST（昨日）
        mk("2026-01-01T16:00:00Z", true),
        mk("2026-01-02T01:00:00Z", false),
        { id: "s", questionId: "q", answeredAt: "2026-01-02T02:00:00Z", transcriptShown: false, kind: "summary", answer: "x" },
      ],
      "2026-01-02T03:00:00Z",
      JST,
    );
    expect(s).toEqual({ answered: 3, choiceCorrect: 1, choiceTotal: 2 });
  });
});
