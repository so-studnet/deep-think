import { describe, expect, it } from "vitest";
import { shuffledOrder } from "./shuffle";

describe("shuffledOrder", () => {
  it("同じ seed なら同じ順番で、すべての番号を 1 回ずつ含む", () => {
    expect(shuffledOrder(4, "q1:0")).toEqual(shuffledOrder(4, "q1:0"));
    expect([...shuffledOrder(4, "q1:0")].sort()).toEqual([0, 1, 2, 3]);
  });
  it("正解の位置がおおむね均等にばらける", () => {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[shuffledOrder(4, `q${i}:0`).indexOf(1)]++;
    for (const c of counts) expect(c).toBeGreaterThan(800);
  });
});
