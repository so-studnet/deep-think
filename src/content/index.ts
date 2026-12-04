import { parsePack } from "@/lib/domain/pack";
import type { Question } from "@/lib/domain/types";
import b1Daily from "./packs/b1-daily.json";
import b2Conversation from "./packs/b2-conversation.json";
import c1Natural from "./packs/c1-natural.json";
import starter from "./packs/starter.json";

// 同梱のパック。新しいパックはここと RAW_PACKS に足す。
export const RAW_PACKS: Record<string, unknown> = {
  starter,
  "b1-daily": b1Daily,
  "b2-conversation": b2Conversation,
  "c1-natural": c1Natural,
};

export const QUESTIONS: Question[] = Object.values(RAW_PACKS).flatMap((raw) => parsePack(raw).pack?.questions ?? []);
