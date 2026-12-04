"use client";

import { useSyncExternalStore } from "react";

// 現在時刻（分単位）。サーバーでの事前描画では null を返し、ブラウザで時刻を読む。

const MINUTE = 60_000;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function subscribe(fn: () => void) {
  listeners.add(fn);
  timer ??= setInterval(() => listeners.forEach((l) => l()), 10_000);
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => Math.floor(Date.now() / MINUTE) * MINUTE;

export function useNowMinute(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
