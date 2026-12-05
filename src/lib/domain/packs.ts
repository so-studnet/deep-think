import { parsePack } from "./pack";
import type { Pack, Question } from "./types";

// 端末に読み込んだパックの管理と、同梱パックとの合成。

export const PACKS_KEY = "deep-think:packs:v1";

export type ImportedPacks = { packs: Pack[] };

export const NO_PACKS: ImportedPacks = { packs: [] };

export function parseImported(raw: string | null): ImportedPacks {
  if (!raw) return NO_PACKS;
  try {
    const v = JSON.parse(raw) as { packs?: unknown };
    if (!Array.isArray(v.packs)) return NO_PACKS;
    return { packs: v.packs.map((p) => parsePack(p).pack).filter((p): p is Pack => p !== null) };
  } catch {
    return NO_PACKS;
  }
}

export type ImportResult =
  | { ok: true; data: ImportedPacks; pack: Pack; skippedIds: string[]; replaced: boolean }
  | { ok: false; reason: string };

/** JSON の文字列からパックを読み込む。同じ id のパックは置き換える。 */
export function importPack(data: ImportedPacks, json: string, bundledIds: readonly string[]): ImportResult {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return { ok: false, reason: "JSON として読めません。" };
  }
  const r = parsePack(v);
  if (!r.pack) return { ok: false, reason: "パックの形式ではありません（version・id・title・questions を確かめてください）。" };
  if (r.pack.questions.length === 0) return { ok: false, reason: "有効な問題が 1 つもありません。" };
  if (bundledIds.includes(r.pack.id)) return { ok: false, reason: `「${r.pack.id}」は同梱のパックと同じ id です。` };
  const replaced = data.packs.some((p) => p.id === r.pack!.id);
  const packs = [...data.packs.filter((p) => p.id !== r.pack!.id), r.pack];
  return { ok: true, data: { packs }, pack: r.pack, skippedIds: r.skippedIds, replaced };
}

export function removePack(data: ImportedPacks, id: string): ImportedPacks {
  return { packs: data.packs.filter((p) => p.id !== id) };
}

/** 同梱 → 読み込んだ順に問題を並べる。問題 id が重なったら先のものを残す。 */
export function allQuestions(bundled: readonly Pack[], imported: readonly Pack[]): Question[] {
  const seen = new Set<string>();
  const out: Question[] = [];
  for (const p of [...bundled, ...imported]) {
    for (const q of p.questions) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      out.push(q);
    }
  }
  return out;
}
