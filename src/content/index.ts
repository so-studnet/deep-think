import { parsePack } from "@/lib/domain/pack";
import type { Pack } from "@/lib/domain/types";

// リポジトリに同梱するパック（版権の切れた本など、公開してよいものだけ）。
// YouTube の字幕から作ったパックは同梱せず、アプリの「設定 → パック」から読み込む。
// 新しいパックは src/content/packs/<名前>.json に置き、ここに足す。
export const RAW_PACKS: Record<string, unknown> = {};

export const BUNDLED_PACKS: Pack[] = Object.values(RAW_PACKS)
  .map((raw) => parsePack(raw).pack)
  .filter((p): p is Pack => p !== null);
