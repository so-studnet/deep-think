import { comprehensionScore, type Grading, type PointStatus } from "@/lib/domain/grading";

const STATUS: Record<PointStatus, { label: string; dot: string }> = {
  covered: { label: "OK", dot: "bg-emerald-500" },
  missing: { label: "抜け", dot: "bg-zinc-400" },
  wrong: { label: "誤り", dot: "bg-rose-500" },
  ambiguous: { label: "あいまい", dot: "bg-amber-500" },
};

/** AI 採点の結果（理解と英語を分けて表示）。 */
export function GradingView({ grading, answer }: { grading: Grading; answer: string }) {
  const score = Math.round(comprehensionScore(grading) * 100);
  const { language } = grading;
  const sameAsAnswer = language.corrected.trim() === answer.trim();
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border border-zinc-200 p-3 dark:border-zinc-800">
        <div className="mb-2 flex items-baseline justify-between">
          <h3 className="font-semibold">内容の理解</h3>
          <span className="text-2xl font-bold tabular-nums">{score}<span className="text-sm font-normal"> / 100</span></span>
        </div>
        <ul className="flex flex-col gap-2 text-sm">
          {grading.points.map((p) => (
            <li key={p.point} className="flex gap-2">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS[p.status].dot}`} aria-hidden />
              <div>
                <p>
                  <span className="mr-1 font-semibold">{STATUS[p.status].label}</span>
                  <span lang="en">{p.point}</span>
                </p>
                {p.comment && <p className="text-zinc-600 dark:text-zinc-400">{p.comment}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-zinc-200 p-3 text-sm dark:border-zinc-800">
        <h3 className="mb-2 font-semibold">英語の添削</h3>
        {language.issues.length === 0 && sameAsAnswer ? (
          <p>文法・語法の誤りは見つかりませんでした。</p>
        ) : (
          <>
            <p className="text-xs">直した文</p>
            <p className="mb-2" lang="en">{language.corrected}</p>
            {language.issues.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {language.issues.map((i, n) => (
                  <li key={n}>
                    <span lang="en" className="line-through decoration-rose-500">{i.original}</span>
                    {" → "}
                    <span lang="en" className="font-semibold">{i.fix}</span>
                    {i.explanation && <span className="block text-zinc-600 dark:text-zinc-400">{i.explanation}</span>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <p className="mt-3 text-xs">ネイティブ風に言うと</p>
        <p lang="en">{language.natural}</p>
      </div>

      {grading.overall && <p className="text-sm">{grading.overall}</p>}
    </div>
  );
}
