import { describe, expect, it } from "vitest";
import { parsePack } from "@/lib/domain/pack";
import { QUESTIONS, RAW_PACKS } from ".";

describe("同梱パック", () => {
  for (const [name, raw] of Object.entries(RAW_PACKS)) {
    it(`${name} の問題がすべて有効`, () => {
      const r = parsePack(raw);
      expect(r.pack).not.toBeNull();
      expect(r.skipped).toBe(0);
    });
  }
  it("問題 id はパックをまたいでも重複しない", () => {
    const ids = QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
