"use client";

import type { GradeRequest, Grading } from "./domain/grading";

export type GradeOutcome =
  | { ok: true; grading: Grading }
  | { ok: false; message: string };

const MESSAGES: Record<string, string> = {
  not_configured: "AI 採点が未設定です（サーバーに GROQ_API_KEY がありません）。",
  bad_passcode: "合言葉が違います。設定画面で入れ直してください。",
  rate_limited: "AI の利用回数の上限に達しました。少し待ってから試してください。",
  bad_output: "AI の返答を読み取れませんでした。",
  upstream: "AI サービスでエラーが起きました。",
};

export async function requestGrade(req: GradeRequest, passcode: string): Promise<GradeOutcome> {
  try {
    const res = await fetch("/api/grade", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-app-passcode": passcode },
      body: JSON.stringify(req),
    });
    const body = (await res.json().catch(() => ({}))) as { grading?: Grading; error?: string };
    if (res.ok && body.grading) return { ok: true, grading: body.grading };
    return { ok: false, message: MESSAGES[body.error ?? ""] ?? `採点できませんでした（${res.status}）。` };
  } catch {
    return { ok: false, message: "通信できませんでした。電波の状態を確かめてください。" };
  }
}
