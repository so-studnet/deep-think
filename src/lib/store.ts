"use client";

import { useMemo, useSyncExternalStore } from "react";
import { BUNDLED_PACKS } from "@/content";
import { ADJUST_KEY, NO_ADJUST, parseAdjust, type ClipAdjust } from "./domain/clip";
import { allQuestions, NO_PACKS, PACKS_KEY, parseImported, type ImportedPacks } from "./domain/packs";
import type { Question } from "./domain/types";
import { EMPTY, parseSaved, STORAGE_KEY, type SavedData } from "./domain/saved";
import { parseSettings, SETTINGS_DEFAULT, SETTINGS_KEY, type Settings } from "./domain/settings";

// ブラウザ内保存のストア。後で別の保存先に差し替えられるよう、subscribe / getSnapshot / update の形を保つ。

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

  const update = (fn: (d: T) => T) => {
    cache = fn(read());
    localStorage.setItem(key, JSON.stringify(cache));
    listeners.forEach((l) => l());
  };

  const use = (): T => useSyncExternalStore(subscribe, read, () => empty);

  return { update, use };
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
