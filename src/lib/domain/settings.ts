import type { LevelSetting } from "./level";
import { LEVELS } from "./types";

// 端末ごとの設定。

export const SETTINGS_KEY = "deep-think:settings:v1";

export type Settings = { level: LevelSetting; rate: number };

export const SETTINGS_DEFAULT: Settings = { level: "auto", rate: 1 };

/** 再生速度。YouTube は 0.25 刻みしか使えないのでそろえる。 */
export const RATES = [0.75, 1, 1.25] as const;

export function parseSettings(raw: string | null): Settings {
  if (!raw) return SETTINGS_DEFAULT;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const level = v.level === "auto" || LEVELS.includes(v.level as never) ? (v.level as LevelSetting) : "auto";
    const rate = RATES.includes(v.rate as never) ? (v.rate as number) : 1;
    return { level, rate };
  } catch {
    return SETTINGS_DEFAULT;
  }
}
