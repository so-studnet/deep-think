import { describe, expect, it } from "vitest";
import { lineParts } from "./line-parts";

const show = (t: string, target?: string) =>
  lineParts(t, target).map((p) => `${p.direction ? "D" : ""}${p.target ? "T" : ""}:${p.text}`);

describe("lineParts", () => {
  it("ト書きも対象もなければ 1 つ", () => {
    expect(show("Hello there.")).toEqual([":Hello there."]);
  });
  it("ト書きを区切る", () => {
    expect(show("[darkly] My aunt died. [Pause] Yes.")).toEqual(["D:[darkly]", ": My aunt died. ", "D:[Pause]", ": Yes."]);
  });
  it("言い換えの対象を区切る", () => {
    expect(show("I'm going to put my shirt on him.", "put my shirt on him")).toEqual([
      ":I'm going to ",
      "T:put my shirt on him",
      ":.",
    ]);
  });
  it("対象がト書きの中にあっても両方の印が付く", () => {
    expect(show("[looking; taking the hint; rising] Well.", "taking the hint")).toEqual([
      "D:[looking; ",
      "DT:taking the hint",
      "D:; rising]",
      ": Well.",
    ]);
  });
  it("対象が見つからなければ印を付けない", () => {
    expect(show("Hello.", "bye")).toEqual([":Hello."]);
  });
});
