import type { Attempt } from "./types";

// 端末間同期の「何を送り・何を受け取るか」を決める純粋関数。
// 基準（base）は、前回の同期でこの端末とサーバーが一致していた状態のハッシュ。
// 3 つ（この端末・サーバー・基準）を比べると、どちらで追加・変更・削除されたかが分かる。

/** 値のハッシュ（FNV-1a）。同じ JSON なら同じ値。 */
export function hashOf(v: unknown): string {
  const s = JSON.stringify(v) ?? "";
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36) + ":" + s.length.toString(36);
}

export type AttemptPlan = {
  /** この端末に残す記録（解答日時の順） */
  merged: Attempt[];
  /** サーバーに送る記録 */
  upsert: Attempt[];
  /** サーバーから消す記録の id */
  remove: string[];
  /** 同期がすべて成功したときの新しい基準 */
  base: Record<string, string>;
};

export function planAttempts(
  local: readonly Attempt[],
  server: readonly Attempt[],
  base: Readonly<Record<string, string>>,
): AttemptPlan {
  const L = new Map(local.map((a) => [a.id, a]));
  const S = new Map(server.map((a) => [a.id, a]));
  const merged: Attempt[] = [];
  const upsert: Attempt[] = [];
  const remove: string[] = [];
  for (const id of new Set([...L.keys(), ...S.keys()])) {
    const l = L.get(id);
    const s = S.get(id);
    const b = base[id];
    if (l && s) {
      const hl = hashOf(l);
      const hs = hashOf(s);
      if (hl === hs || hl === b) merged.push(s); // 同じ、またはサーバー側だけが変わった
      else {
        merged.push(l); // この端末だけが変わった（両方変わったときもこの端末を優先）
        upsert.push(l);
      }
    } else if (l) {
      if (b === undefined) {
        merged.push(l); // この端末で新しく解いた
        upsert.push(l);
      } // 基準にあるのにサーバーにない＝別の端末で消された → ここでも消す
    } else if (s) {
      if (b === undefined) merged.push(s); // 別の端末で新しく解いた
      else remove.push(id); // この端末で消した
    }
  }
  merged.sort((a, b) => a.answeredAt.localeCompare(b.answeredAt) || a.id.localeCompare(b.id));
  return { merged, upsert, remove, base: Object.fromEntries(merged.map((a) => [a.id, hashOf(a)])) };
}

export type KvSide<T> = { value: T; at: string };
export type KvPlan<T> = { value: T; push: boolean; hash: string };

/**
 * 設定などの 1 つの値。どちらか一方だけが変わっていればそれを使い、
 * 両方変わっていたら新しく変えたほう（at が後）を使う。サーバーになければ送る。
 */
export function planKv<T>(local: KvSide<T>, server: KvSide<T> | null, base: string | undefined): KvPlan<T> {
  const hl = hashOf(local.value);
  if (!server) return { value: local.value, push: true, hash: hl };
  const hs = hashOf(server.value);
  if (hl === hs) return { value: server.value, push: false, hash: hs };
  const takeServer = hl === base ? true : hs === base ? false : server.at > local.at;
  return takeServer ? { value: server.value, push: false, hash: hs } : { value: local.value, push: true, hash: hl };
}
