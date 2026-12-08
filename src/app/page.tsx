"use client";

import { useEffect, useRef, useState } from "react";
import { GradeCard } from "@/components/GradeCard";
import { ScorecardView } from "@/components/ScorecardView";
import { SetupForm } from "@/components/SetupForm";
import { useInterview } from "@/ui/use-interview";

export default function Home() {
  const { state, start, answer, reset } = useInterview();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const last = state.turns.at(-1);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [last?.question, last?.feedback, state.phase]);

  const submit = () => {
    if (!draft.trim()) return;
    answer(draft);
    setDraft("");
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Mock Interviewer</h1>
          {state.config && (
            <p className="text-sm text-zinc-500">
              {state.config.seniority} {state.config.role} · question {Math.min(state.turns.length, state.config.totalQuestions)} of {state.config.totalQuestions}
            </p>
          )}
        </div>
        {state.phase !== "setup" && (
          <button onClick={reset} className="text-sm text-zinc-500 underline">Quit</button>
        )}
      </header>

      {state.phase === "setup" && !state.turns.length && <SetupForm onStart={start} />}

      <ol className="flex flex-col gap-6" aria-live="polite">
        {state.turns.map((t, i) => {
          const isLast = i === state.turns.length - 1;
          return (
            <li key={t.index} className="flex flex-col gap-3">
              <div className="max-w-[90%] self-start rounded-2xl rounded-tl-sm bg-zinc-100 px-4 py-3 dark:bg-zinc-900">
                <span className="mb-1 block text-xs font-semibold uppercase text-indigo-600">Interviewer · Q{t.index + 1}</span>
                {t.question}
                {isLast && state.streamingPart === "question" && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-indigo-500 align-middle" />}
              </div>
              {t.answer && (
                <div className="max-w-[90%] self-end whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-indigo-600 px-4 py-3 text-white">{t.answer}</div>
              )}
              {t.answer && <GradeCard grade={t.grade} feedback={t.feedback} streaming={isLast && state.streamingPart === "feedback"} />}
            </li>
          );
        })}
      </ol>

      {state.error && (
        <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100">
          {state.error.message}
          {state.error.retryable && last?.answer && !last.grade && (
            <button onClick={() => answer(last.answer!)} className="ml-3 underline">Retry</button>
          )}
        </div>
      )}

      {state.phase === "awaiting_answer" && (
        <form className="sticky bottom-4 flex flex-col gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-950" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) submit(); }}
            rows={5}
            maxLength={6000}
            placeholder="Type your answer… (⌘/Ctrl + Enter to send)"
            className="w-full resize-y bg-transparent outline-none"
          />
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>{draft.length}/6000</span>
            <button disabled={!draft.trim()} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">Send answer</button>
          </div>
        </form>
      )}

      {state.phase === "completed" && state.scorecard && <ScorecardView card={state.scorecard} onRestart={reset} />}
      <div ref={bottomRef} />
    </main>
  );
}
