"use client";

import { useMemo, useSyncExternalStore } from "react";
import { BUNDLED_PACKS } from "@/content";
import { ADJUST_KEY, NO_ADJUST, parseAdjust, type ClipAdjust } from "./domain/clip";
import { allQuestions, NO_PACKS, PACKS_KEY, parseImported, type ImportedPacks } from "./domain/packs";
import type { Question } from "./domain/types";
import { EMPTY, parseSaved, STORAGE_KEY, type SavedData } from "./domain/saved";
import { parseSettings, SETTINGS_DEFAULT, SETTINGS_KEY, type Settings } from "./domain/settings";

// ブラウザ内保存のストア。この端末の保存が正本で、ログインしていれば lib/sync.ts がサーバーと同期する。

/** この端末で値を変えたときに呼ばれる（同期の予約に使う）。 */
const changeListeners = new Set<(key: string) => void>();
export function onLocalChange(fn: (key: string) => void): () => void {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}

function createStore<T>(key: string, parse: (raw: string | null) => T, empty: T) {
  const listeners = new Set<() => void>();
  let cache: T | null = null;

  const read = (): T => (cache ??= parse(localStorage.getItem(key)));

  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      cache = null;
      fn();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
    };
  };

  const write = (v: T) => {
    cache = v;
    localStorage.setItem(key, JSON.stringify(cache));
    listeners.forEach((l) => l());
  };

  /** この端末での変更（同期の対象になる） */
  const update = (fn: (d: T) => T) => {
    write(fn(read()));
    changeListeners.forEach((l) => l(key));
  };

  const use = (): T => useSyncExternalStore(subscribe, read, () => empty);

  /** 同期で受け取った値を書き込む（この端末の変更としては数えない）。生の JSON を検証して入れる。 */
  const replace = (data: unknown) => write(parse(JSON.stringify(data)));

  return { update, use, read, replace, key };
}

const saved = createStore<SavedData>(STORAGE_KEY, parseSaved, EMPTY);
export const update = saved.update;
export const useSaved = saved.use;

const settings = createStore<Settings>(SETTINGS_KEY, parseSettings, SETTINGS_DEFAULT);
export const updateSettings = settings.update;
export const useSettings = settings.use;

const packs = createStore<ImportedPacks>(PACKS_KEY, parseImported, NO_PACKS);
export const updatePacks = packs.update;
export const usePacks = packs.use;

const adjust = createStore<ClipAdjust>(ADJUST_KEY, parseAdjust, NO_ADJUST);
export const updateAdjust = adjust.update;
export const useAdjust = adjust.use;

/** 同期するストア。kv の名前はサーバーの dt_kv.key。 */
export const syncStores = { saved, kv: { settings, packs, "clip-adjust": adjust } } as const;

/** 同梱のパックと、この端末に読み込んだパックの問題すべて。 */
export function useQuestions(): Question[] {
  const imported = usePacks().packs;
  return useMemo(() => allQuestions(BUNDLED_PACKS, imported), [imported]);
}

/** crypto.randomUUID は https / localhost でしか使えないので代替を用意する。 */
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
