import type { Scorecard } from "@/core/domain/interview";
import { RUBRIC } from "@/core/domain/rubric";

const VERDICT: Record<Scorecard["verdict"], string> = {
  strong_hire: "Strong hire",
  hire: "Hire",
  lean_no_hire: "Lean no hire",
  no_hire: "No hire",
};

export function ScorecardView({ card, onRestart }: { card: Scorecard; onRestart: () => void }) {
  return (
    <section className="grid gap-4 rounded-2xl border-2 border-indigo-200 bg-indigo-50 p-6 dark:border-indigo-900 dark:bg-indigo-950/40">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">Interview complete</h2>
        <span className="text-3xl font-bold">{card.averageScore}<span className="text-base text-zinc-500">/100</span></span>
      </div>
      <p className="text-lg">Verdict: <strong>{VERDICT[card.verdict]}</strong> · {card.answered} answers graded</p>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {RUBRIC.map((c) => (
          <li key={c.id} className="flex justify-between rounded-lg bg-white/70 px-3 py-2 dark:bg-zinc-900/60">
            <span>{c.name}</span><span className="font-semibold">{card.perCriterion[c.id] ?? "–"} / 5</span>
          </li>
        ))}
      </ul>
      <button onClick={onRestart} className="justify-self-start rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700">
        Start another interview
      </button>
    </section>
  );
}
