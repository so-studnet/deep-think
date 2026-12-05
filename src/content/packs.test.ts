import { describe, expect, it } from "vitest";
import { parsePack } from "@/lib/domain/pack";
import { allQuestions } from "@/lib/domain/packs";
import { BUNDLED_PACKS, RAW_PACKS } from ".";

describe("同梱パック", () => {
  for (const [name, raw] of Object.entries(RAW_PACKS)) {
    it(`${name} の問題がすべて有効`, () => {
      const r = parsePack(raw);
      expect(r.pack).not.toBeNull();
      expect(r.skippedIds).toEqual([]);
    });
  }
  it("問題 id はパックをまたいでも重複しない", () => {
    const ids = BUNDLED_PACKS.flatMap((p) => p.questions.map((q) => q.id));
    expect(allQuestions(BUNDLED_PACKS, []).length).toBe(ids.length);
  });
});
