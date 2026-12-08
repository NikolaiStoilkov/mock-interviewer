import { RUBRIC, type ScoredGrade } from "@/core/domain/rubric";

export function GradeCard({ grade, feedback, streaming }: { grade?: ScoredGrade; feedback: string; streaming: boolean }) {
  if (!grade) {
    return <div className="animate-pulse rounded-xl bg-zinc-100 p-4 text-sm text-zinc-500 dark:bg-zinc-900">Grading your answer against the rubric…</div>;
  }
  const color = grade.overall >= 70 ? "text-emerald-600" : grade.overall >= 45 ? "text-amber-600" : "text-rose-600";
  return (
    <div className="grid gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-semibold uppercase tracking-wide text-zinc-500">Rubric score</span>
        <span className={`text-2xl font-bold ${color}`}>{grade.overall}<span className="text-sm text-zinc-400">/100</span></span>
      </div>
      <ul className="grid gap-2">
        {RUBRIC.map((c) => {
          const s = grade.scores.find((x) => x.criterion === c.id);
          return (
            <li key={c.id} className="grid gap-1 text-sm" title={s?.evidence}>
              <div className="flex justify-between"><span>{c.name}</span><span className="text-zinc-500">{s?.score}/5</span></div>
              <div className="h-1.5 rounded bg-zinc-200 dark:bg-zinc-800">
                <div className="h-1.5 rounded bg-indigo-500 transition-all" style={{ width: `${((s?.score ?? 0) / 5) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="whitespace-pre-wrap text-sm leading-relaxed">
        {feedback}
        {streaming && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-500 align-middle" />}
      </p>
      {!streaming && grade.idealAnswerOutline.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-indigo-600">What a strong answer covers</summary>
          <ul className="mt-2 list-disc pl-5 text-zinc-600 dark:text-zinc-400">
            {grade.idealAnswerOutline.map((p) => <li key={p}>{p}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}
