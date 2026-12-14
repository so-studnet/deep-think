import { describe, expect, it } from "vitest";
import { hashOf, planAttempts, planKv } from "./sync";
import type { Attempt } from "./types";

const at = (id: string, selected = 0, day = 1): Attempt => ({
  id,
  questionId: "q",
  answeredAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  transcriptShown: true,
  kind: "choice",
  selected,
  correct: selected === 0,
});
const baseOf = (...xs: Attempt[]) => Object.fromEntries(xs.map((a) => [a.id, hashOf(a)]));

describe("hashOf", () => {
  it("同じ内容なら同じ、違えば違う", () => {
    expect(hashOf({ a: 1 })).toBe(hashOf({ a: 1 }));
    expect(hashOf({ a: 1 })).not.toBe(hashOf({ a: 2 }));
  });
});

describe("planAttempts", () => {
  it("初めての同期は両方を合わせ、この端末だけのものを送る", () => {
    const p = planAttempts([at("a", 0, 2)], [at("b", 0, 1)], {});
    expect(p.merged.map((a) => a.id)).toEqual(["b", "a"]); // 解答日時の順
    expect(p.upsert.map((a) => a.id)).toEqual(["a"]);
    expect(p.remove).toEqual([]);
    expect(Object.keys(p.base).sort()).toEqual(["a", "b"]);
  });
  it("一致していれば何も送らない", () => {
    const p = planAttempts([at("a")], [at("a")], baseOf(at("a")));
    expect(p.upsert).toEqual([]);
    expect(p.remove).toEqual([]);
  });
  it("この端末で消した記録はサーバーからも消す", () => {
    const p = planAttempts([], [at("a")], baseOf(at("a")));
    expect(p.merged).toEqual([]);
    expect(p.remove).toEqual(["a"]);
  });
  it("別の端末で消された記録はこの端末からも消す（送り返さない）", () => {
    const p = planAttempts([at("a")], [], baseOf(at("a")));
    expect(p.merged).toEqual([]);
    expect(p.upsert).toEqual([]);
  });
  it("サーバー側だけが変わっていれば受け取る", () => {
    const p = planAttempts([at("a", 0)], [at("a", 1)], baseOf(at("a", 0)));
    expect((p.merged[0] as { selected: number }).selected).toBe(1);
    expect(p.upsert).toEqual([]);
  });
  it("この端末だけが変わっていれば送る（両方変わったときもこの端末を優先）", () => {
    const mine = planAttempts([at("a", 1)], [at("a", 0)], baseOf(at("a", 0)));
    expect(mine.upsert.map((a) => a.id)).toEqual(["a"]);
    const both = planAttempts([at("a", 1)], [at("a", 2)], baseOf(at("a", 0)));
    expect((both.merged[0] as { selected: number }).selected).toBe(1);
    expect(both.upsert).toHaveLength(1);
  });
});

describe("planKv", () => {
  const L = (value: number, t = "2026-12-01T00:00:00Z") => ({ value, at: t });
  it("サーバーになければ送る", () => {
    expect(planKv(L(1), null, undefined)).toMatchObject({ value: 1, push: true });
  });
  it("一方だけ変わっていればそちら", () => {
    expect(planKv(L(1), L(2), hashOf(1))).toMatchObject({ value: 2, push: false });
    expect(planKv(L(2), L(1), hashOf(1))).toMatchObject({ value: 2, push: true });
  });
  it("両方変わっていれば新しく変えたほう", () => {
    expect(planKv(L(2, "2026-12-02T00:00:00Z"), L(3, "2026-12-01T00:00:00Z"), hashOf(1))).toMatchObject({ value: 2, push: true });
    expect(planKv(L(2, "2026-12-01T00:00:00Z"), L(3, "2026-12-02T00:00:00Z"), hashOf(1))).toMatchObject({ value: 3, push: false });
  });
  it("同じなら何もしない", () => {
    expect(planKv(L(1), L(1), undefined)).toMatchObject({ value: 1, push: false, hash: hashOf(1) });
  });
});
