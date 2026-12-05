"use client";

import { listeningOnlyRate, statsByKind } from "@/lib/domain/history";
import { attemptScore } from "@/lib/domain/queue";
import { useQuestions, useSaved } from "@/lib/store";
import { GradingView } from "./grading-view";
import { Credit, KIND_LABEL, labelOf, ModelAnswer, Transcript } from "./practice";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function History() {
  const { attempts } = useSaved();
  const QUESTIONS = useQuestions();
  const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
  const recent = [...attempts].sort((a, b) => b.answeredAt.localeCompare(a.answeredAt)).slice(0, 50);
  const kinds = statsByKind(QUESTIONS, attempts);
  const listening = listeningOnlyRate(attempts);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-5 px-4 pt-4 pb-6">
      <h1 className="text-lg font-semibold">履歴</h1>

      {attempts.length === 0 ? (
        <p>まだ解答がありません。</p>
      ) : (
        <>
          <section className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
            <h2 className="mb-2 font-semibold">種類ごとの成績（直近 20 回）</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {kinds.map((k) => (
                <li key={k.kind} className="flex items-center gap-3">
                  <span className="w-20 shrink-0">{KIND_LABEL[k.kind]}</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                    <span className="block h-full rounded-full bg-indigo-500" style={{ width: pct(k.average) }} />
                  </span>
                  <span className="w-20 text-right tabular-nums">{pct(k.average)}（{k.count}）</span>
                </li>
              ))}
            </ul>
            {listening !== null && (
              <p className="mt-3 text-sm">本文を見ずに解いた割合：{pct(listening)}</p>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="font-semibold">最近の解答</h2>
            <ul className="flex flex-col gap-2">
              {recent.map((a) => {
                const q = byId.get(a.questionId);
                if (!q) return null;
                const s = attemptScore(a);
                const when = new Date(a.answeredAt).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
                return (
                  <li key={a.id}>
                    <details className="rounded-2xl border border-zinc-200 dark:border-zinc-800">
                      <summary className="flex cursor-pointer items-center gap-2 p-3 text-sm">
                        <span
                          aria-hidden
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${s === null ? "bg-zinc-300" : s >= 0.8 ? "bg-emerald-500" : s >= 0.5 ? "bg-amber-500" : "bg-rose-500"}`}
                        />
                        <span className="flex-1 truncate">
                          <span lang="en">{q.passage.title}</span>
                          <span className="ml-2 text-xs">{labelOf(q)} · {q.passage.level}</span>
                        </span>
                        <span className="tabular-nums">{s === null ? "-" : pct(s)}</span>
                        <span className="w-20 text-right text-xs tabular-nums">{when}</span>
                      </summary>
                      <div className="flex flex-col gap-3 border-t border-zinc-200 p-3 dark:border-zinc-800">
                        <Credit passage={q.passage} />
                        <Transcript question={q} />
                        {a.kind === "choice" && q.task.kind === "choice" ? (
                          <div className="text-sm">
                            <p lang="en" className="font-semibold">{q.task.question}</p>
                            <p>あなた：<span lang="en">{q.task.options[a.selected]}</span></p>
                            {!a.correct && <p>正解：<span lang="en">{q.task.options[q.task.answerIndex]}</span></p>}
                            <p className="mt-1">{q.task.explanation}</p>
                          </div>
                        ) : a.kind !== "choice" ? (
                          <>
                            <div className="text-sm">
                              <p className="text-xs">あなたの解答</p>
                              <p lang="en">{a.answer}</p>
                            </div>
                            {a.grading && <GradingView grading={a.grading} answer={a.answer} />}
                            <ModelAnswer question={q} />
                          </>
                        ) : null}
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
