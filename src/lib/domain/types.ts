// 問題・解答記録の型。問題は JSON のパック（src/content/packs）から読み込む。

import type { FollowUp, Grading } from "./grading";

export const LEVELS = ["B1", "B2", "C1", "C2"] as const;
export type Level = (typeof LEVELS)[number];

export const GENRES = ["dialogue", "monologue", "narration", "voicemail", "announcement"] as const;
export type Genre = (typeof GENRES)[number];

/** 1 行の発話。会話文なら speaker を付ける。t は音声・動画の中の開始秒（あれば）。 */
export type Line = { speaker?: string; text: string; t?: number };

/** 素材の出どころと再生のしかた。start / end は秒。 */
export type Source =
  | { kind: "youtube"; videoId: string; start: number; end: number; channel: string; videoTitle: string }
  | { kind: "audio"; url: string; start: number; end: number; credit: string }
  | { kind: "text" };

/** 本から取ったときの書誌情報。 */
export type Work = { title: string; author: string; year?: number; textUrl?: string };

export type Passage = {
  level: Level;
  genre: Genre;
  title: string;
  /** 場面の説明（日本語）。聞く前に表示する。 */
  situation: string;
  source: Source;
  work?: Work;
  lines: Line[];
  /** 採点用の要点（英語、3〜4 個）。 */
  keyPoints: string[];
};

export const CHOICE_TYPES = ["gist", "detail", "intent", "attitude", "implication", "vocab", "next"] as const;
export type ChoiceType = (typeof CHOICE_TYPES)[number];

export type SummaryTask = { kind: "summary"; modelAnswer: string };
export type ParaphraseTask = {
  kind: "paraphrase";
  /** 言い換える表現（直訳できない慣用句・ことわざ・比喩など）。本文中の語句をそのまま入れる。 */
  target: string;
  modelAnswer: string;
};
export type ChoiceTask = {
  kind: "choice";
  type: ChoiceType;
  question: string;
  options: string[];
  answerIndex: number;
  /** 解説（日本語）。 */
  explanation: string;
};
export type Task = SummaryTask | ParaphraseTask | ChoiceTask;
export type TaskKind = Task["kind"];

export type Question = { id: string; passage: Passage; task: Task };

export type Pack = { version: 1; id: string; title: string; questions: Question[] };

/** 1 回の解答の記録。 */
export type Attempt = {
  id: string;
  questionId: string;
  /** ISO 8601（UTC） */
  answeredAt: string;
  /** 解答前に本文を表示したか */
  transcriptShown: boolean;
} & (
  | { kind: "choice"; selected: number; correct: boolean }
  | {
      kind: "summary" | "paraphrase";
      answer: string;
      /** AI 採点の結果（問い直しがあれば、その後の最終結果） */
      grading?: Grading;
      followUp?: FollowUp;
      /** AI 採点が使えないときの自己評価 */
      selfCheck?: SelfCheck;
    }
);

/** AI 採点が使えないときの自己評価。 */
export type SelfCheck = "good" | "partial" | "missed";
