"use client";

import { useSyncExternalStore } from "react";
import { EMPTY, parseSaved, STORAGE_KEY, type SavedData } from "./domain/saved";

// ブラウザ内保存のストア。後で Supabase 実装に差し替えられるよう、この形（subscribe / getSnapshot / update）を保つ。

const listeners = new Set<() => void>();
let cache: SavedData | null = null;

function read(): SavedData {
  if (cache) return cache;
  cache = parseSaved(localStorage.getItem(STORAGE_KEY));
  return cache;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    cache = null;
    fn();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export function update(fn: (d: SavedData) => SavedData) {
  const next = fn(read());
  cache = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function useSaved(): SavedData {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** crypto.randomUUID は https / localhost でしか使えないので代替を用意する。 */
export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
