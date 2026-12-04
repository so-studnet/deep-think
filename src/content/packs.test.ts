import { describe, expect, it } from "vitest";
import { parsePack } from "@/lib/domain/pack";
import starter from "./packs/starter.json";

describe("同梱パック", () => {
  it("starter の問題がすべて有効", () => {
    const r = parsePack(starter);
    expect(r.skipped).toBe(0);
    expect(r.pack?.questions).toHaveLength(10);
  });
});
