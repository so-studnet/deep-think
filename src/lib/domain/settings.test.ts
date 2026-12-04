import { describe, expect, it } from "vitest";
import { parseSettings, SETTINGS_DEFAULT } from "./settings";

describe("parseSettings", () => {
  it("壊れた値は既定値に", () => {
    expect(parseSettings(null)).toEqual(SETTINGS_DEFAULT);
    expect(parseSettings("x")).toEqual(SETTINGS_DEFAULT);
    expect(parseSettings(JSON.stringify({ level: "Z9", passcode: 3, rate: 5 }))).toEqual(SETTINGS_DEFAULT);
  });
  it("正しい値は読む", () => {
    expect(parseSettings(JSON.stringify({ level: "B2", passcode: "p", rate: 0.8 }))).toEqual({ level: "B2", passcode: "p", rate: 0.8 });
  });
});
