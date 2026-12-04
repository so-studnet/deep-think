"use client";

import { useState } from "react";
import { QUESTIONS } from "@/content";
import { pickNext } from "@/lib/domain/queue";
import { todayStats } from "@/lib/domain/stats";
import type { Attempt, ChoiceTask, Question, SelfCheck } from "@/lib/domain/types";
import { newId, update, useSaved } from "@/lib/store";
import { useNowMinute } from "@/lib/use-now";
import { Player } from "./player";

const KIND_LABEL: Record<string, string> = {
  summary: "要約",
  paraphrase: "言い換え",
  gist: "要点",
  intent: "意図",
  vocab: "語の意味",
  next: "次のひと言",
};

const labelOf = (q: Question) => (q.task.kind === "choice" ? KIND_LABEL[q.task.type] : KIND_LABEL[q.task.kind]);

export function Practice() {
  const { attempts } = useSaved();
  const [currentId, setCurrentId] = useState<string | null>(null);
  const current =
    QUESTIONS.find((q) => q.id === currentId) ?? pickNext(QUESTIONS, attempts) ?? null;
  const [answered, setAnswered] = useState<Attempt | null>(null);
  const [transcriptShown, setTranscriptShown] = useState(false);

  const now = useNowMinute();
  const stats =
    now === null ? null : todayStats(attempts, new Date(now).toISOString(), new Date(now).getTimezoneOffset());

  if (!current) return <p className="p-6">問題がありません。</p>;

  const save = (a: Attempt) => {
    setCurrentId(current.id); // 解答で出題順が変わっても、この問題を表示し続ける
    setAnswered(a);
    update((d) => ({ attempts: [...d.attempts, a] }));
  };

  const base = () => ({
    id: newId(),
    questionId: current.id,
    answeredAt: new Date().toISOString(),
    transcriptShown,
  });

  const next = () => {
    const q = pickNext(QUESTIONS, attempts, current.id);
    setCurrentId(q?.id ?? null);
    setAnswered(null);
    setTranscriptShown(false);
    window.scrollTo({ top: 0 });
  };

  const { passage, task } = current;
  const showTranscript = transcriptShown || answered !== null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-4 pb-10">
      <header className="flex items-center justify-between text-sm">
        <span className="font-semibold">Deep Think</span>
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
          <span className="truncate">{passage.situation}</span>
        </div>

        <Player key={current.id} lines={passage.lines} />

        {showTranscript ? (
          <div className="flex flex-col gap-1.5 rounded-2xl bg-zinc-50 p-3 leading-relaxed dark:bg-zinc-900" lang="en">
            {passage.lines.map((l, i) => (
              <p key={i}>
                {l.speaker && <span className="font-semibold">{l.speaker}: </span>}
                {task.kind === "paraphrase" && l.text.includes(task.target) ? (
                  <Highlight text={l.text} target={task.target} />
                ) : (
                  l.text
                )}
              </p>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setTranscriptShown(true)}
            className="self-start text-sm underline underline-offset-4"
          >
            本文を見る
          </button>
        )}
      </section>

      {task.kind === "choice" ? (
        <ChoiceArea
          key={current.id}
          task={task}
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
          onSubmit={(answer) => save({ ...base(), kind: task.kind, answer })}
          onSelfCheck={(selfCheck) => {
            if (!answered) return;
            const updated = { ...answered, selfCheck } as Attempt;
            setAnswered(updated);
            update((d) => ({ attempts: d.attempts.map((a) => (a.id === updated.id ? updated : a)) }));
          }}
        />
      )}

      {answered && (answered.kind === "choice" || answered.selfCheck) && (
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

function Highlight({ text, target }: { text: string; target: string }) {
  const i = text.indexOf(target);
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-amber-200 px-0.5 text-inherit dark:bg-amber-800">{target}</mark>
      {text.slice(i + target.length)}
    </>
  );
}

function ChoiceArea({
  task,
  answered,
  onAnswer,
}: {
  task: ChoiceTask;
  answered: Extract<Attempt, { kind: "choice" }> | null;
  onAnswer: (i: number) => void;
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold" lang="en">{task.question}</h2>
      <ul className="flex flex-col gap-2">
        {task.options.map((opt, i) => {
          const isAnswer = i === task.answerIndex;
          const isSelected = answered?.selected === i;
          const state = !answered ? "" : isAnswer ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : isSelected ? "border-rose-500 bg-rose-50 dark:bg-rose-950" : "opacity-60";
          return (
            <li key={i}>
              <button
                type="button"
                disabled={answered !== null}
                onClick={() => onAnswer(i)}
                className={`flex w-full items-start gap-3 rounded-2xl border-2 border-zinc-200 p-3 text-left dark:border-zinc-800 ${state}`}
                lang="en"
              >
                <span className="font-mono text-sm leading-6">{"ABCD"[i] ?? i + 1}</span>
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
  onSelfCheck,
}: {
  question: Question;
  answered: Extract<Attempt, { kind: "summary" | "paraphrase" }> | null;
  onSubmit: (answer: string) => void;
  onSelfCheck: (s: SelfCheck) => void;
}) {
  const [text, setText] = useState("");
  const task = question.task;
  if (task.kind === "choice") return null;

  const prompt =
    task.kind === "summary"
      ? "内容を英語 1〜2 文で要約してください。"
      : "黄色の文を、意味を変えずに別の英語で言い換えてください。";

  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{prompt}</h2>
      {task.kind === "paraphrase" && !answered && (
        <p className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950" lang="en">
          {task.target}
        </p>
      )}
      {answered ? (
        <>
          <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
            <p className="mb-1 text-xs">あなたの解答</p>
            <p lang="en">{answered.answer}</p>
          </div>
          <div className="rounded-2xl bg-zinc-50 p-3 text-sm leading-relaxed dark:bg-zinc-900">
            <p className="mb-1 font-semibold">解答例</p>
            <p lang="en">{task.modelAnswer}</p>
            {task.kind === "summary" && (
              <>
                <p className="mt-3 mb-1 font-semibold">押さえたい要点</p>
                <ul className="list-disc pl-5" lang="en">
                  {question.passage.keyPoints.map((k) => (
                    <li key={k}>{k}</li>
                  ))}
                </ul>
              </>
            )}
            <p className="mt-3 text-xs">AI 採点は次の段階で付けます。いまは自己評価してください。</p>
          </div>
          <div role="group" aria-label="自己評価" className="grid grid-cols-3 gap-2">
            {SELF_CHECKS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={answered.selfCheck === s.value}
                onClick={() => onSelfCheck(s.value)}
                className={`h-12 rounded-xl border-2 text-sm ${answered.selfCheck === s.value ? "border-indigo-600 font-semibold" : "border-zinc-200 dark:border-zinc-800"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) onSubmit(text.trim());
          }}
        >
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            lang="en"
            autoCapitalize="sentences"
            spellCheck={false}
            placeholder="Type in English..."
            className="rounded-2xl border-2 border-zinc-200 bg-transparent p-3 text-base dark:border-zinc-800"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="h-14 rounded-2xl bg-indigo-600 text-lg font-semibold text-white disabled:opacity-40"
          >
            答え合わせ
          </button>
        </form>
      )}
    </section>
  );
}
