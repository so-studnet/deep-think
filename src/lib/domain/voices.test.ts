import { describe, expect, it } from "vitest";
import { assignVoices, rankEnglishVoices } from "./voices";

const v = (name: string, lang: string) => ({ name, lang });

describe("rankEnglishVoices", () => {
  it("英語だけを en-US 優先で並べ、Natural を上げる", () => {
    const r = rankEnglishVoices([v("Kyoko", "ja-JP"), v("Daniel", "en-GB"), v("Fred", "en-US"), v("Aria Natural", "en-US")]);
    expect(r.map((x) => x.name)).toEqual(["Aria Natural", "Fred", "Daniel"]);
  });
});

describe("assignVoices", () => {
  const lines = [{ speaker: "A", text: "1" }, { speaker: "B", text: "2" }, { speaker: "A", text: "3" }];
  it("話し手ごとに別の声", () => {
    const m = assignVoices(lines, [v("x", "en-US"), v("y", "en-GB")]);
    expect(m.get("A")?.name).toBe("x");
    expect(m.get("B")?.name).toBe("y");
  });
  it("声が 1 つなら使い回す。英語の声がなければ null", () => {
    expect(assignVoices(lines, [v("x", "en-US")]).get("B")?.name).toBe("x");
    expect(assignVoices(lines, [v("k", "ja-JP")]).get("A")).toBeNull();
  });
});
