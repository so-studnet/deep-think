"use client";

import { useEffect } from "react";
import { startSync } from "@/lib/sync";

/** アプリを開いたときに同期を始める（ログインしていなければ何もしない）。 */
export function SyncBoot() {
  useEffect(() => startSync(), []);
  return null;
}
