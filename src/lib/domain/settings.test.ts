import { describe, expect, it } from "vitest";
import { parseSettings, SETTINGS_DEFAULT } from "./settings";

describe("parseSettings", () => {
  it("壊れた値は既定値に", () => {
    expect(parseSettings(null)).toEqual(SETTINGS_DEFAULT);
    expect(parseSettings("x")).toEqual(SETTINGS_DEFAULT);
    expect(parseSettings(JSON.stringify({ level: "Z9", rate: 5 }))).toEqual(SETTINGS_DEFAULT);
  });
  it("正しい値は読む", () => {
    expect(parseSettings(JSON.stringify({ level: "B2", rate: 0.75 }))).toEqual({ level: "B2", rate: 0.75 });
  });
  it("以前の版で保存した合言葉は読み捨てる", () => {
    expect(parseSettings(JSON.stringify({ level: "B2", passcode: "old", rate: 1 }))).toEqual({ level: "B2", rate: 1 });
  });
});
