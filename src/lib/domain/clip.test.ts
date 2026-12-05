import { describe, expect, it } from "vitest";
import { adjustedRange, formatTime, nudge, parseAdjust } from "./clip";
import type { Source } from "./types";

const yt: Source = { kind: "youtube", videoId: "dQw4w9WgXcQ", start: 10, end: 40, channel: "c", videoTitle: "v" };

describe("adjustedRange", () => {
  it("ずれを足す。本文だけの素材は null", () => {
    expect(adjustedRange(yt)).toEqual({ start: 10, end: 40 });
    expect(adjustedRange(yt, { start: -1.5, end: 2 })).toEqual({ start: 8.5, end: 42 });
    expect(adjustedRange({ kind: "text" })).toBeNull();
  });
  it("開始は 0 未満にならず、終了は開始の 1 秒以上あと", () => {
    expect(adjustedRange(yt, { start: -20, end: 0 })?.start).toBe(0);
    expect(adjustedRange(yt, { start: 0, end: -30 })).toEqual({ start: 10, end: 11 });
  });
});

describe("nudge", () => {
  it("0.5 秒ずつずらし、0 に戻ったら消す", () => {
    let a = nudge({}, "q", "start", -0.5);
    expect(a).toEqual({ q: { start: -0.5, end: 0 } });
    a = nudge(a, "q", "start", 0.5);
    expect(a).toEqual({});
  });
  it("±30 秒まで", () => {
    let a = {};
    for (let i = 0; i < 100; i++) a = nudge(a, "q", "end", 1);
    expect(a).toEqual({ q: { start: 0, end: 30 } });
  });
});

describe("parseAdjust / formatTime", () => {
  it("壊れた値は捨てる", () => {
    expect(parseAdjust(JSON.stringify({ a: { start: 1, end: 2 }, b: { start: "x" } }))).toEqual({ a: { start: 1, end: 2 } });
    expect(parseAdjust("{")).toEqual({});
  });
  it("m:ss.s", () => {
    expect(formatTime(83.25)).toBe("1:23.3");
    expect(formatTime(5)).toBe("0:05.0");
  });
});
