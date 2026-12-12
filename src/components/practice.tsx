"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { nudge } from "@/lib/domain/clip";
import type { FollowUp, Grading } from "@/lib/domain/grading";
import { poolFor, resolveLevel } from "@/lib/domain/level";
import { lineParts } from "@/lib/domain/line-parts";
import { pickNext } from "@/lib/domain/queue";
import { shuffledOrder } from "@/lib/domain/shuffle";
import { todayStats } from "@/lib/domain/stats";
import type { Attempt, ChoiceTask, Passage, Question, SelfCheck } from "@/lib/domain/types";
import { requestGrade } from "@/lib/grade-client";
import {
  newId,
  update,
  updateAdjust,
  updateSettings,
  useAdjust,
  useQuestions,
  useSaved,
  useSettings,
} from "@/lib/store";
import { useNowMinute } from "@/lib/use-now";
import { GradingView } from "./grading-view";
import { MediaPlayer, type MediaHandle } from "./media-player";

export const KIND_LABEL: Record<string, string> = {
  summary: "要約",
  paraphrase: "言い換え",
  gist: "要点",
  detail: "細部",
  intent: "意図",
  attitude: "態度",
  implication: "言外の意味",
  vocab: "語の意味",
  next: "次のひと言",
};

export const labelOf = (q: Question) =>
  q.task.kind === "choice" ? KIND_LABEL[q.task.type] : KIND_LABEL[q.task.kind];

type TextAttempt = Extract<Attempt, { kind: "summary" | "paraphrase" }>;

export function Practice() {
  const { attempts } = useSaved();
  const settings = useSettings();
  const QUESTIONS = useQuestions();
  const adjust = useAdjust();
  const media = useRef<MediaHandle>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [answered, setAnswered] = useState<Attempt | null>(null);
  const [audioOpen, setAudioOpen] = useState(false);

  const level = resolveLevel(settings.level, QUESTIONS, attempts);
  const pool = level ? poolFor(QUESTIONS, attempts, level) : QUESTIONS;
  const current = QUESTIONS.find((q) => q.id === currentId) ?? pickNext(pool, attempts) ?? null;

  const now = useNowMinute();
  const stats =
    now === null ? null : todayStats(attempts, new Date(now).toISOString(), new Date(now).getTimezoneOffset());

  if (!current) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3 px-4 pt-8">
        <p className="font-semibold">問題がありません。</p>
        <p className="text-sm">
          問題のパック（JSON ファイル）を <Link href="/settings" className="underline underline-offset-4">設定 → パック</Link> から読み込んでください。
        </p>
      </div>
    );
  }

  const save = (a: Attempt) => {
    setCurrentId(current.id); // 解答で出題順が変わっても、この問題を表示し続ける
    setAnswered(a);
    update((d) => ({ attempts: [...d.attempts, a] }));
  };
  const replace = (a: Attempt) => {
    setAnswered(a);
    update((d) => ({ attempts: d.attempts.map((x) => (x.id === a.id ? a : x)) }));
  };

  const base = () => ({
    id: newId(),
    questionId: current.id,
    answeredAt: new Date().toISOString(),
    transcriptShown: true, // 本文はいつも見える（読んで解くのが基本）
  });

  const next = () => {
    const q = pickNext(pool, attempts, current.id);
    setCurrentId(q?.id ?? null);
    setAnswered(null);
    setAudioOpen(false);
    window.scrollTo({ top: 0 });
  };

  const { passage, task } = current;
  const canGoNext =
    answered !== null &&
    (answered.kind === "choice" ||
      answered.selfCheck !== undefined ||
      (answered.grading !== undefined && answered.grading.followUp === null) ||
      (answered.grading !== undefined && answered.followUp !== undefined));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-4 pb-6">
      <header className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          Deep Think{level && <span className="ml-2 font-normal">レベル {level}{settings.level === "auto" ? "（自動）" : ""}</span>}
        </span>
        {stats && (
          <span>
            今日 {stats.answered} 問
            {stats.choiceTotal > 0 && ` · 選択 ${stats.choiceCorrect}/${stats.choiceTotal}`}
          </span>
        )}
      </header>

      <section className="flex flex-col gap-3 rounded-3xl border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">{passage.level}</span>
          <span className="rounded-full bg-indigo-100 px-2 py-0.5 dark:bg-indigo-950">{labelOf(current)}</span>
        </div>
        <p className="text-sm leading-relaxed">{passage.situation}</p>

        <Transcript
          question={current}
          large
          onPlayLine={audioOpen ? (start, end) => media.current?.playRange(start, end) : undefined}
        />
        <Credit passage={passage} />

        {audioOpen ? (
          <MediaPlayer
            key={current.id}
            ref={media}
            passage={passage}
            rate={settings.rate}
            onRate={(rate) => updateSettings((s) => ({ ...s, rate }))}
            shift={adjust[current.id]}
            onNudge={(edge, delta) => updateAdjust((a) => nudge(a, current.id, edge, delta))}
            onReset={() =>
              updateAdjust((a) => {
                const rest = { ...a };
                delete rest[current.id];
                return rest;
              })
            }
          />
        ) : (
          <button
            type="button"
            onClick={() => setAudioOpen(true)}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl border-2 border-zinc-200 text-base dark:border-zinc-800"
          >
            <span aria-hidden>🔊</span>
            {passage.source.kind === "text" ? "読み上げで聞く" : "音声で聞く"}
          </button>
        )}
      </section>

      {task.kind === "choice" ? (
        <ChoiceArea
          key={current.id}
          task={task}
          seed={`${current.id}:${attempts.filter((a) => a.questionId === current.id).length}`}
          answered={answered?.kind === "choice" ? answered : null}
          onAnswer={(selected) =>
            save({ ...base(), kind: "choice", selected, correct: selected === task.answerIndex })
          }
        />
      ) : (
        <TextArea
          key={current.id}
          question={current}
          answered={answered && answered.kind !== "choice" ? answered : null}
          onSubmit={(answer, grading) => save({ ...base(), kind: task.kind, answer, ...(grading ? { grading } : {}) })}
          onUpdate={(patch) => {
            if (answered && answered.kind !== "choice") replace({ ...answered, ...patch });
          }}
        />
      )}

      {canGoNext && (
        <button
          type="button"
          onClick={next}
          className="h-14 rounded-2xl bg-zinc-900 text-lg font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          次の問題へ
        </button>
      )}
    </div>
  );
}

/** 素材の出どころ（チャンネル・本の書誌）。 */
export function Credit({ passage }: { passage: Passage }) {
  const { source, work } = passage;
  if (source.kind === "youtube") {
    return (
      <p className="text-xs">
        <a
          href={`https://www.youtube.com/watch?v=${source.videoId}&t=${Math.floor(source.start)}s`}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          lang="en"
        >
          {source.channel} · {source.videoTitle}
        </a>
      </p>
    );
  }
  if (!work) return null;
  return (
    <p className="text-xs" lang="en">
      {work.textUrl ? (
        <a href={work.textUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
          <i>{work.title}</i>
        </a>
      ) : (
        <i>{work.title}</i>
      )}{" "}
      by {work.author}
      {work.year ? ` (${work.year})` : ""}
      {source.kind === "audio" && <span> · audio: {source.credit}</span>}
    </p>
  );
}

/** 本文の次の行の時刻（なければ区間の終わり）。 */
function lineEnd(passage: Passage, i: number): number | null {
  const next = passage.lines.slice(i + 1).find((l) => l.t !== undefined)?.t;
  if (next !== undefined) return next;
  return passage.source.kind === "text" ? null : passage.source.end;
}

export function Transcript({
  question,
  onPlayLine,
  large = false,
}: {
  question: Question;
  onPlayLine?: (start: number, end: number) => void;
  /** 練習画面では本文が主役なので大きめの字にする */
  large?: boolean;
}) {
  const { passage, task } = question;
  return (
    <div
      className={`flex flex-col rounded-2xl bg-zinc-50 p-3 dark:bg-zinc-900 ${large ? "gap-3 text-[17px] leading-7" : "gap-1.5 leading-relaxed"}`}
      lang="en"
    >
      {passage.lines.map((l, i) => (
        <p key={i}>
          {onPlayLine && l.t !== undefined && lineEnd(passage, i) !== null && (
            <button
              type="button"
              onClick={() => onPlayLine(l.t!, lineEnd(passage, i)!)}
              aria-label="この文を聞く"
              className="mr-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 align-middle text-xs text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300"
            >
              ▶
            </button>
          )}
          {l.speaker && <span className="font-semibold">{l.speaker}: </span>}
          {lineParts(l.text, task.kind === "paraphrase" ? task.target : undefined).map((part, j) => {
            const cls = `${part.direction ? "text-zinc-500 italic dark:text-zinc-400" : ""} ${part.target ? "rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-800" : ""}`.trim();
            if (part.target) return <mark key={j} className={cls}>{part.text}</mark>;
            return cls ? <span key={j} className={cls}>{part.text}</span> : part.text;
          })}
        </p>
      ))}
    </div>
  );
}

function ChoiceArea({
  task,
  seed,
  answered,
  onAnswer,
}: {
  task: ChoiceTask;
  /** 選択肢の並べ替えの種。最初の表示で固定する。 */
  seed: string;
  answered: Extract<Attempt, { kind: "choice" }> | null;
  onAnswer: (i: number) => void;
}) {
  const [order] = useState(() => shuffledOrder(task.options.length, seed));
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold" lang="en">{task.question}</h2>
      <ul className="flex flex-col gap-2">
        {order.map((i, pos) => {
          const opt = task.options[i];
          const isAnswer = i === task.answerIndex;
          const isSelected = answered?.selected === i;
          const state = !answered
            ? ""
            : isAnswer
              ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950"
              : isSelected
                ? "border-rose-500 bg-rose-50 dark:bg-rose-950"
                : "opacity-60";
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered !== null}
                onClick={() => onAnswer(i)}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 border-zinc-200 p-3 text-left dark:border-zinc-800 ${state}`}
                lang="en"
              >
                <span className="font-mono text-sm leading-6">{"ABCD"[pos] ?? pos + 1}</span>
                <span className="leading-6">{opt}</span>
                {answered && isAnswer && <span className="ml-auto shrink-0 text-sm" lang="ja">正解</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {answered && (
        <div className="rounded-2xl bg-zinc-50 p-3 text-sm leading-relaxed dark:bg-zinc-900">
          <p className="mb-1 font-semibold">{answered.correct ? "正解！" : "不正解"}</p>
          <p>{task.explanation}</p>
        </div>
      )}
    </section>
  );
}

const SELF_CHECKS: { value: SelfCheck; label: string }[] = [
  { value: "good", label: "できた" },
  { value: "partial", label: "一部" },
  { value: "missed", label: "できなかった" },
];

function TextArea({
  question,
  answered,
  onSubmit,
  onUpdate,
}: {
  question: Question;
  answered: TextAttempt | null;
  onSubmit: (answer: string, grading: Grading | null) => void;
  onUpdate: (patch: Partial<TextAttempt>) => void;
}) {
  const [text, setText] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const task = question.task;
  if (task.kind === "choice") return null;

  const prompt =
    task.kind === "summary"
      ? "内容を英語 1〜2 文で要約してください。"
      : "黄色の表現を、この場面での意味が伝わるように別の英語で言い換えてください（直訳ではなく）。";

  const submit = async () => {
    const answer = text.trim();
    if (!answer || busy) return;
    setBusy(true);
    const r = await requestGrade({ question, answer });
    setBusy(false);
    setError(r.ok ? null : r.message);
    onSubmit(answer, r.ok ? r.grading : null);
  };

  const submitFollowUp = async (followUp: FollowUp) => {
    if (!answered || busy) return;
    setBusy(true);
    const r = await requestGrade({ question, answer: answered.answer, followUp });
    setBusy(false);
    if (r.ok) {
      setError(null);
      onUpdate({ grading: r.grading, followUp });
    } else {
      setError(r.message);
    }
  };

  const skipFollowUp = () => {
    if (answered?.grading) onUpdate({ grading: { ...answered.grading, followUp: null } });
  };

  if (!answered) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{prompt}</h2>
        {task.kind === "paraphrase" && (
          <p className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950" lang="en">{task.target}</p>
        )}
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={1000}
            lang="en"
            autoCapitalize="sentences"
            spellCheck={false}
            placeholder="Type in English..."
            className="rounded-2xl border-2 border-zinc-200 bg-transparent p-3 text-base dark:border-zinc-800"
          />
          <button
            type="submit"
            disabled={!text.trim() || busy}
            className="h-14 rounded-2xl bg-indigo-600 text-lg font-semibold text-white disabled:opacity-40"
          >
            {busy ? "AI が採点中…" : "採点する"}
          </button>
        </form>
      </section>
    );
  }

  const g = answered.grading;
  const pendingFollowUp = g?.followUp && !answered.followUp ? g.followUp : null;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{prompt}</h2>
      <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
        <p className="mb-1 text-xs">あなたの解答</p>
        <p lang="en">{answered.answer}</p>
        {answered.followUp && (
          <>
            <p className="mt-2 mb-1 text-xs">問い直し：<span lang="en">{answered.followUp.question}</span></p>
            <p lang="en">{answered.followUp.reply}</p>
          </>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm dark:bg-rose-950">{error}</p>}

      {pendingFollowUp ? (
        <form
          className="flex flex-col gap-3 rounded-2xl border-2 border-amber-400 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (reply.trim()) void submitFollowUp({ question: pendingFollowUp, reply: reply.trim() });
          }}
        >
          <p className="text-sm font-semibold">あいまいな点があります。答えてください。</p>
          <p lang="en">{pendingFollowUp}</p>
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            rows={2}
            maxLength={1000}
            lang="en"
            spellCheck={false}
            placeholder="Type in English..."
            className="rounded-xl border-2 border-zinc-200 bg-transparent p-3 text-base dark:border-zinc-800"
          />
          <div className="flex gap-2">
            <button type="button" onClick={skipFollowUp} className="h-12 flex-1 rounded-xl border-2 border-zinc-200 text-sm dark:border-zinc-800">
              答えずに結果を見る
            </button>
            <button
              type="submit"
              disabled={!reply.trim() || busy}
              className="h-12 flex-[2] rounded-xl bg-indigo-600 font-semibold text-white disabled:opacity-40"
            >
              {busy ? "採点中…" : "答える"}
            </button>
          </div>
        </form>
      ) : g ? (
        <GradingView grading={g} answer={answered.answer} />
      ) : null}

      {!pendingFollowUp && <ModelAnswer question={question} />}

      {!g && (
        <>
          <p className="text-sm">AI 採点ができなかったので、解答例と比べて自己評価してください。</p>
          <div role="group" aria-label="自己評価" className="grid grid-cols-3 gap-2">
            {SELF_CHECKS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={answered.selfCheck === s.value}
                onClick={() => onUpdate({ selfCheck: s.value })}
                className={`h-12 rounded-xl border-2 text-sm ${answered.selfCheck === s.value ? "border-indigo-600 font-semibold" : "border-zinc-200 dark:border-zinc-800"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function ModelAnswer({ question }: { question: Question }) {
  const { task, passage } = question;
  if (task.kind === "choice") return null;
  return (
    <details className="rounded-2xl bg-zinc-50 p-3 text-sm leading-relaxed dark:bg-zinc-900" open>
      <summary className="font-semibold">解答例</summary>
      <p className="mt-1" lang="en">{task.modelAnswer}</p>
      {task.kind === "summary" && (
        <>
          <p className="mt-3 mb-1 font-semibold">押さえたい要点</p>
          <ul className="list-disc pl-5" lang="en">
            {passage.keyPoints.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
