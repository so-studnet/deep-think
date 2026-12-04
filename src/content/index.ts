import { parsePack } from "@/lib/domain/pack";
import type { Question } from "@/lib/domain/types";
import starter from "./packs/starter.json";

// 同梱のパック。新しいパックはここに足す。
const RAW_PACKS: unknown[] = [starter];

export const QUESTIONS: Question[] = RAW_PACKS.flatMap((raw) => parsePack(raw).pack?.questions ?? []);
