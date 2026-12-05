import { describe, expect, it } from "vitest";
import { allQuestions, importPack, NO_PACKS, parseImported, removePack } from "./packs";

const q = (id: string) => ({
  id,
  passage: {
    level: "B2", genre: "monologue", title: id, situation: "-",
    source: { kind: "youtube", videoId: "dQw4w9WgXcQ", start: 1, end: 30, channel: "c", videoTitle: "v" },
    lines: [{ text: "Hello." }], keyPoints: ["k"],
  },
  task: { kind: "summary", modelAnswer: "m" },
});
const pack = (id: string, ids: string[]) => JSON.stringify({ version: 1, id, title: id, questions: ids.map(q) });

describe("importPack", () => {
  it("読み込み、同じ id は置き換える", () => {
    const a = importPack(NO_PACKS, pack("w1", ["a", "b"]), []);
    expect(a.ok && a.data.packs.map((p) => p.id)).toEqual(["w1"]);
    if (!a.ok) return;
    const b = importPack(a.data, pack("w1", ["a"]), []);
    expect(b.ok && b.replaced).toBe(true);
    expect(b.ok && b.data.packs[0].questions).toHaveLength(1);
  });
  it("壊れた JSON・空のパック・同梱と同じ id は断る", () => {
    expect(importPack(NO_PACKS, "{", []).ok).toBe(false);
    expect(importPack(NO_PACKS, pack("w1", []), []).ok).toBe(false);
    expect(importPack(NO_PACKS, pack("books", ["a"]), ["books"]).ok).toBe(false);
  });
  it("壊れた問題の id を返す", () => {
    const json = JSON.stringify({ version: 1, id: "w", title: "w", questions: [q("a"), { id: "broken" }] });
    const r = importPack(NO_PACKS, json, []);
    expect(r.ok && r.skippedIds).toEqual(["broken"]);
  });
});

describe("保存と合成", () => {
  it("保存した形から読み戻す。壊れたパックは捨てる", () => {
    const r = importPack(NO_PACKS, pack("w1", ["a"]), []);
    if (!r.ok) throw new Error();
    const raw = JSON.stringify({ packs: [...r.data.packs, { id: "bad" }] });
    expect(parseImported(raw).packs.map((p) => p.id)).toEqual(["w1"]);
    expect(parseImported("x")).toEqual(NO_PACKS);
  });
  it("削除と、問題 id の重複を除いた合成", () => {
    const a = importPack(NO_PACKS, pack("w1", ["a", "b"]), []);
    const b = a.ok ? importPack(a.data, pack("w2", ["b", "c"]), []) : a;
    if (!b.ok) throw new Error();
    expect(allQuestions([], b.data.packs).map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(removePack(b.data, "w1").packs.map((p) => p.id)).toEqual(["w2"]);
  });
});
